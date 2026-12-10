import logging
import re
from decimal import Decimal
from urllib.parse import urlparse

import requests
from django.conf import settings
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView


logger = logging.getLogger(__name__)
SASPAY_CHECKOUT_URL = "https://api.saspay.me/api/v1/checkout-sessions/"


def _is_saspay_checkout_url(value):
    if not isinstance(value, str):
        return False
    parsed = urlparse(value)
    hostname = (parsed.hostname or "").lower()
    trusted_host = hostname == "saspay.me" or hostname.endswith(".saspay.me")
    return (
        parsed.scheme == "https"
        and trusted_host
        and parsed.username is None
        and parsed.password is None
        and parsed.port in (None, 443)
    )

# Prices and entitlements are server-controlled; the browser sends only a SKU.
EMAIL_PLANS = {
    "PM-PER-BAS": {
        "name": "Personal Basic",
        "price": 15000,
        "mailboxes": "1",
        "storage": "1 GB total",
    },
    "PM-PER-PWR": {
        "name": "Personal Power",
        "price": 30000,
        "mailboxes": "5",
        "storage": "10 GB total",
    },
    "PM-PER-ULT": {
        "name": "Personal Ultimate",
        "price": 45000,
        "mailboxes": "15",
        "storage": "25 GB total",
    },
    "PM-PER-DLX": {
        "name": "Personal Deluxe",
        "price": 60000,
        "mailboxes": "Unlimited*",
        "storage": "100 GB total",
    },
    "PM-BIZ-STA": {
        "name": "Business Starter",
        "price": 50000,
        "mailboxes": "5",
        "storage": "800 MB per mailbox",
    },
    "PM-BIZ-BAS": {
        "name": "Business Basic",
        "price": 60000,
        "mailboxes": "20",
        "storage": "3 GB per mailbox",
    },
    "PM-BIZ-PWR": {
        "name": "Business Power",
        "price": 85000,
        "mailboxes": "100",
        "storage": "7 GB per mailbox",
    },
    "PM-BIZ-DLX": {
        "name": "Business Deluxe",
        "price": 105000,
        "mailboxes": "Unlimited*",
        "storage": "14 GB per mailbox",
    },
}

HOSTING_VPS_PLANS = {
    "PM-HST-ECO": {
        "name": "EKO Hosting",
        "price": 15000,
    },
    "PM-HST-PRO": {
        "name": "EKO PRO Hosting",
        "price": 22000,
    },
    "PM-HST-BIZ": {
        "name": "EKO BUSINESS Hosting",
        "price": 49900,
    },
    "PM-VPS-153": {
        "name": "EKO VPS 153",
        "price": 5417,
    },
    "PM-VPS-96": {
        "name": "EKO VPS 96",
        "price": 7417,
    },
}

WEBSITE_PLANS = {
    "PM-WEB-PRESENCE": {
        "name": "Presence",
        "price": 100000,
    },
    "PM-WEB-BUSINESS": {
        "name": "Business",
        "price": 200000,
    },
}


class EmailPlanCheckoutView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "email_checkout"

    def post(self, request):
        api_key = getattr(settings, "SASPAY_API_KEY", "")
        if not api_key:
            return Response(
                {"detail": "Email plan payments are not configured."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        sku = request.data.get("sku")
        plan = EMAIL_PLANS.get(sku) if isinstance(sku, str) else None
        if plan is None:
            return Response(
                {"detail": "Choose a published fixed-price email plan."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        amount = Decimal(plan["price"]).quantize(Decimal("0.01"))
        user = request.user
        customer_name = " ".join(
            part for part in (user.first_name, user.last_name) if part
        ) or user.email
        return_url = f"{settings.FRONTEND_URL.rstrip('/')}/offers/email?payment=return"
        payload = {
            "amount": str(amount),
            "currency": "XAF",
            "country": "CM",
            "description": f"Annual professional email plan: {plan['name']} ({sku})",
            "customer_email": user.email,
            "customer_name": customer_name,
            "return_url": return_url,
        }

        try:
            response = requests.post(
                SASPAY_CHECKOUT_URL,
                json=payload,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                timeout=(3, 15),
            )
            if not response.ok:
                provider_body = {}
                try:
                    parsed_body = response.json()
                    if isinstance(parsed_body, dict):
                        provider_body = parsed_body
                except ValueError:
                    pass

                raw_code = provider_body.get("code") or provider_body.get("error")
                provider_code = (
                    raw_code
                    if isinstance(raw_code, str)
                    and re.fullmatch(r"[A-Za-z0-9_.-]{1,80}", raw_code)
                    else ""
                )
                logger.warning(
                    "SasPay rejected email checkout (HTTP %s, code=%s).",
                    response.status_code,
                    provider_code or "unavailable",
                )
                detail = f"SasPay rejected checkout (HTTP {response.status_code}"
                if provider_code:
                    detail += f"; code: {provider_code}"
                detail += ")."
                return Response(
                    {
                        "code": "saspay_checkout_rejected",
                        "provider_code": provider_code,
                        "detail": detail,
                    },
                    status=status.HTTP_502_BAD_GATEWAY,
                )
            body = response.json()
            if not isinstance(body, dict):
                raise ValueError("SasPay returned a non-object checkout response.")
            data = body.get("data", body)
            if not isinstance(data, dict):
                raise ValueError("SasPay returned an invalid checkout payload.")
            checkout_url = data.get("checkout_url")
            if not _is_saspay_checkout_url(checkout_url):
                raise ValueError("SasPay returned a checkout URL outside its secure domain.")
        except requests.RequestException:
            logger.warning("SasPay email-plan checkout request could not reach the API.")
            return Response(
                {
                    "code": "saspay_unreachable",
                    "detail": "Could not connect to SasPay. Check the backend network and retry.",
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except ValueError as error:
            logger.warning("SasPay email checkout returned an invalid response: %s", error)
            return Response(
                {
                    "code": "saspay_invalid_response",
                    "detail": str(error),
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {"checkout_url": checkout_url, "amount": str(amount), "currency": "XAF"},
            status=status.HTTP_201_CREATED,
        )


class WebsitePlanCheckoutView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "website_checkout"

    def post(self, request):
        api_key = getattr(settings, "SASPAY_API_KEY", "")
        if not api_key:
            return Response(
                {"detail": "Website plan payments are not configured."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        sku = request.data.get("sku")
        plan = WEBSITE_PLANS.get(sku) if isinstance(sku, str) else None
        if plan is None:
            return Response(
                {"detail": "Choose a published fixed-price website plan."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        amount = Decimal(plan["price"]).quantize(Decimal("0.01"))
        user = request.user
        customer_name = " ".join(
            part for part in (user.first_name, user.last_name) if part
        ) or user.email
        payload = {
            "amount": str(amount),
            "currency": "XAF",
            "country": "CM",
            "description": f"Website service package: {plan['name']} ({sku})",
            "customer_email": user.email,
            "customer_name": customer_name,
            "return_url": f"{settings.FRONTEND_URL.rstrip('/')}/offers/websites?payment=return",
        }

        try:
            response = requests.post(
                SASPAY_CHECKOUT_URL,
                json=payload,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                timeout=(3, 15),
            )
            if not response.ok:
                provider_body = {}
                try:
                    parsed_body = response.json()
                    if isinstance(parsed_body, dict):
                        provider_body = parsed_body
                except ValueError:
                    pass

                raw_code = provider_body.get("code") or provider_body.get("error")
                provider_code = (
                    raw_code
                    if isinstance(raw_code, str)
                    and re.fullmatch(r"[A-Za-z0-9_.-]{1,80}", raw_code)
                    else ""
                )
                logger.warning(
                    "SasPay rejected website checkout (HTTP %s, code=%s).",
                    response.status_code,
                    provider_code or "unavailable",
                )
                return Response(
                    {
                        "code": "saspay_checkout_rejected",
                        "provider_code": provider_code,
                        "detail": f"SasPay rejected checkout (HTTP {response.status_code}"
                        + (f"; code: {provider_code}" if provider_code else "")
                        + ").",
                    },
                    status=status.HTTP_502_BAD_GATEWAY,
                )
            body = response.json()
            if not isinstance(body, dict):
                raise ValueError("SasPay returned a non-object checkout response.")
            data = body.get("data", body)
            if not isinstance(data, dict):
                raise ValueError("SasPay returned an invalid checkout payload.")
            checkout_url = data.get("checkout_url")
            if not _is_saspay_checkout_url(checkout_url):
                raise ValueError("SasPay returned a checkout URL outside its secure domain.")
        except requests.RequestException:
            return Response(
                {
                    "code": "saspay_unreachable",
                    "detail": "Could not connect to SasPay. Check the backend network and retry.",
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except ValueError as error:
            logger.warning("SasPay website checkout returned an invalid response: %s", error)
            return Response(
                {
                    "code": "saspay_invalid_response",
                    "detail": str(error),
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {"checkout_url": checkout_url, "amount": str(amount), "currency": "XAF"},
            status=status.HTTP_201_CREATED,
        )


class HostingVpsPlanCheckoutView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "hosting_checkout"

    def post(self, request):
        api_key = getattr(settings, "SASPAY_API_KEY", "")
        if not api_key:
            return Response(
                {"detail": "Hosting and VPS plan payments are not configured."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        sku = request.data.get("sku")
        plan = HOSTING_VPS_PLANS.get(sku) if isinstance(sku, str) else None
        if plan is None:
            return Response(
                {"detail": "Choose a published hosting or VPS plan."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        amount = Decimal(plan["price"]).quantize(Decimal("0.01"))
        user = request.user
        customer_name = " ".join(
            part for part in (user.first_name, user.last_name) if part
        ) or user.email
        return_url = f"{settings.FRONTEND_URL.rstrip('/')}/offers/hosting-vps?payment=return"
        payload = {
            "amount": str(amount),
            "currency": "XAF",
            "country": "CM",
            "description": f"Hosting or VPS plan: {plan['name']} ({sku})",
            "customer_email": user.email,
            "customer_name": customer_name,
            "return_url": return_url,
        }

        try:
            response = requests.post(
                SASPAY_CHECKOUT_URL,
                json=payload,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                timeout=(3, 15),
            )
            if not response.ok:
                provider_body = {}
                try:
                    parsed_body = response.json()
                    if isinstance(parsed_body, dict):
                        provider_body = parsed_body
                except ValueError:
                    pass

                raw_code = provider_body.get("code") or provider_body.get("error")
                provider_code = (
                    raw_code
                    if isinstance(raw_code, str)
                    and re.fullmatch(r"[A-Za-z0-9_.-]{1,80}", raw_code)
                    else ""
                )
                return Response(
                    {
                        "code": "saspay_checkout_rejected",
                        "provider_code": provider_code,
                        "detail": f"SasPay rejected checkout (HTTP {response.status_code}"
                        + (f"; code: {provider_code}" if provider_code else "")
                        + ").",
                    },
                    status=status.HTTP_502_BAD_GATEWAY,
                )
            body = response.json()
            if not isinstance(body, dict):
                raise ValueError("SasPay returned a non-object checkout response.")
            data = body.get("data", body)
            if not isinstance(data, dict):
                raise ValueError("SasPay returned an invalid checkout payload.")
            checkout_url = data.get("checkout_url")
            if not _is_saspay_checkout_url(checkout_url):
                raise ValueError("SasPay returned a checkout URL outside its secure domain.")
        except requests.RequestException:
            return Response(
                {
                    "code": "saspay_unreachable",
                    "detail": "Could not connect to SasPay. Check the backend network and retry.",
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except ValueError as error:
            logger.warning("SasPay hosting checkout returned an invalid response: %s", error)
            return Response(
                {
                    "code": "saspay_invalid_response",
                    "detail": str(error),
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {"checkout_url": checkout_url, "amount": str(amount), "currency": "XAF"},
            status=status.HTTP_201_CREATED,
        )
