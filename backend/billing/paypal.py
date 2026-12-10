import logging
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from urllib.parse import quote
from uuid import uuid4

import requests
from django.conf import settings
from django.db import DatabaseError, transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import PayPalPayment
from .views import EMAIL_PLANS, HOSTING_VPS_PLANS, WEBSITE_PLANS
from catalogue.models import ProductVersion


logger = logging.getLogger(__name__)
FX_URL = "https://api.frankfurter.dev/v2/rate/eur/usd"
XAF_PER_EUR = Decimal("655.957")
TIMEOUT = (3, 12)


class PayPalCredentialsRejected(Exception):
    pass


def _paypal_base_url():
    mode = getattr(settings, "PAYPAL_MODE", "sandbox").strip().lower()
    return "https://api-m.paypal.com" if mode == "live" else "https://api-m.sandbox.paypal.com"


def _paypal_credentials():
    client_id = getattr(settings, "PAYPAL_CLIENT_ID", "").strip()
    secret = getattr(settings, "PAYPAL_CLIENT_SECRET", "").strip()
    if not client_id or not secret:
        return None
    return client_id, secret


def _paypal_token():
    credentials = _paypal_credentials()
    if not credentials:
        raise RuntimeError("PayPal is not configured.")
    response = requests.post(
        f"{_paypal_base_url()}/v1/oauth2/token",
        auth=credentials,
        data={"grant_type": "client_credentials"},
        headers={"Accept": "application/json", "Accept-Language": "en_US"},
        timeout=TIMEOUT,
    )
    if response.status_code in {401, 403}:
        raise PayPalCredentialsRejected
    response.raise_for_status()
    token = response.json().get("access_token")
    if not isinstance(token, str) or not token:
        raise ValueError("PayPal access token was missing.")
    return token


def _domain_cart(domains):
    from domains.views import DOMAIN_PATTERN, DOMAIN_PRICE_MARKUP
    from domains.services import (
        DomainSearchInputError,
        DomainSearchProviderError,
        DomainSearchProviderRateLimit,
        DomainSearchProviderTimeout,
        get_supported_tlds,
        search_domains,
    )

    if not isinstance(domains, list) or not domains or len(domains) > 20 or any(not isinstance(item, str) for item in domains):
        raise ValueError("Select between 1 and 20 domains.")
    extensions = get_supported_tlds()
    normalized = []
    for candidate in domains:
        domain = candidate.strip().lower()
        if not DOMAIN_PATTERN.fullmatch(domain):
            raise ValueError("One or more domains are invalid or unsupported.")
        extension = next((tld for tld in sorted(extensions, key=len, reverse=True) if domain.endswith(tld)), None)
        if not extension or domain == extension[1:] or "." in domain[:-len(extension)]:
            raise ValueError("One or more domains are invalid or unsupported.")
        if domain not in normalized:
            normalized.append(domain)

    results = []
    for domain in normalized:
        extension = next(tld for tld in sorted(extensions, key=len, reverse=True) if domain.endswith(tld))
        result = search_domains(domain[:-len(extension)], [extension])[0]
        if not result["available"] or result["price"] is None:
            raise ValueError(f"{domain} is no longer available at the displayed price.")
        results.append(result)

    amount = sum((Decimal(str(item["price"])) * DOMAIN_PRICE_MARKUP for item in results), Decimal("0"))
    return normalized, amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _price_for_purchase(data):
    purchase_type = data.get("purchase_type")
    if purchase_type == "catalogue":
        try:
            product_id = int(data.get("product_id"))
        except (TypeError, ValueError):
            raise ValueError("Choose a published catalogue offer.")
        version = (
            ProductVersion.objects.select_related("product")
            .filter(
                product_id=product_id,
                product__is_published=True,
                product__family__is_active=True,
                status="approved",
                effective_from__lte=timezone.localdate(),
            )
            .order_by("-effective_from", "-version")
            .first()
        )
        if version is None:
            raise ValueError("This offer is no longer available.")
        amount = Decimal(version.price)
        if amount <= 0 or version.currency != "XAF":
            raise ValueError("This offer cannot currently be paid through PayPal.")
        return purchase_type, version.product.sku, version.product.name_en, [], amount, version.currency, None, version

    if purchase_type == "domain":
        domains, amount = _domain_cart(data.get("domains"))
        return purchase_type, "", "Domain registration: " + ", ".join(domains), domains, amount, "USD", None, None

    plan_map = {"email": EMAIL_PLANS, "website": WEBSITE_PLANS, "hosting": HOSTING_VPS_PLANS}.get(purchase_type)
    sku = data.get("sku")
    plan = plan_map.get(sku) if plan_map and isinstance(sku, str) else None
    if not plan:
        raise ValueError("Choose a published fixed-price plan.")
    amount = Decimal(plan["price"])
    return purchase_type, sku, plan["name"], [], amount, "XAF", None, None


def _convert_to_usd(amount, currency):
    if currency == "USD":
        return amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP), None
    response = requests.get(FX_URL, timeout=TIMEOUT)
    response.raise_for_status()
    eur_usd_rate = Decimal(str(response.json()["rate"]))
    rate = eur_usd_rate / XAF_PER_EUR
    if rate <= 0:
        raise ValueError("The XAF/USD exchange rate is invalid.")
    return (amount * rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP), rate


class PayPalCreateOrderView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "paypal_checkout"

    def post(self, request):
        if not _paypal_credentials():
            return Response({"detail": "PayPal payments are not configured."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        try:
            purchase_type, sku, description, domains, source_amount, source_currency, _, product_version = _price_for_purchase(request.data)
            amount, rate = _convert_to_usd(source_amount, source_currency)
            if amount <= 0:
                raise ValueError("The checkout amount is invalid.")
        except (ValueError, InvalidOperation) as error:
            return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)
        except requests.RequestException as error:
            logger.warning(
                "PayPal XAF/USD rate request failed (type=%s, HTTP=%s).",
                type(error).__name__,
                getattr(getattr(error, "response", None), "status_code", "unavailable"),
            )
            return Response({"detail": "The current exchange rate could not be loaded. Please retry."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except PayPalCredentialsRejected:
            logger.warning("PayPal rejected the configured credentials for the selected mode.")
            return Response({"code": "paypal_credentials_rejected", "detail": "PayPal rejected these credentials. Check that PAYPAL_MODE matches the Client ID and secret: sandbox credentials need sandbox mode; live credentials need live mode."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except Exception as error:
            from domains.services import DomainSearchProviderError
            if isinstance(error, DomainSearchProviderError):
                return Response({"detail": "Domain availability could not be confirmed. Please retry."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
            logger.exception("PayPal order pricing failed.")
            return Response({"detail": "Payment could not be started. Please retry."}, status=status.HTTP_502_BAD_GATEWAY)

        base_url = _paypal_base_url()
        frontend_url = settings.FRONTEND_URL.rstrip("/")
        return_path = {"domain": "/offers/domain", "email": "/offers/email", "website": "/offers/websites", "hosting": "/offers/hosting-vps", "catalogue": "/checkout"}[purchase_type]
        return_url = f"{frontend_url}{return_path}?paypal=return"
        cancel_url = f"{frontend_url}{return_path}?paypal=cancelled"
        try:
            token = _paypal_token()
            create_response = requests.post(
                f"{base_url}/v2/checkout/orders",
                headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json", "PayPal-Request-Id": str(uuid4())},
                json={
                    "intent": "CAPTURE",
                    "purchase_units": [{"custom_id": str(request.user.pk), "description": description[:127], "amount": {"currency_code": "USD", "value": str(amount)}}],
                    "payment_source": {"paypal": {"experience_context": {"return_url": return_url, "cancel_url": cancel_url, "user_action": "PAY_NOW"}}},
                },
                timeout=TIMEOUT,
            )
            if create_response.status_code in {401, 403}:
                raise PayPalCredentialsRejected
            create_response.raise_for_status()
            body = create_response.json()
            order_id = body.get("id")
            approval_url = next((item.get("href") for item in body.get("links", []) if item.get("rel") in {"approve", "payer-action"}), None)
            if not isinstance(order_id, str) or not isinstance(approval_url, str) or not approval_url.startswith("https://www.paypal.com/") and not approval_url.startswith("https://www.sandbox.paypal.com/"):
                raise ValueError("PayPal did not return a valid approval link.")
            PayPalPayment.objects.create(
                user=request.user, paypal_order_id=order_id, purchase_type=purchase_type, sku=sku,
                product_version=product_version, description=description[:255], domains=domains, source_amount=source_amount,
                source_currency=source_currency, amount=amount, currency="USD", exchange_rate=rate,
            )
        except requests.RequestException as error:
            logger.warning(
                "PayPal order creation failed (type=%s, HTTP=%s).",
                type(error).__name__,
                getattr(getattr(error, "response", None), "status_code", "unavailable"),
            )
            return Response({"detail": "PayPal could not start the payment. Please retry."}, status=status.HTTP_502_BAD_GATEWAY)
        except PayPalCredentialsRejected:
            logger.warning("PayPal rejected the configured credentials for the selected mode.")
            return Response({"code": "paypal_credentials_rejected", "detail": "PayPal rejected these credentials. Check that PAYPAL_MODE matches the Client ID and secret: sandbox credentials need sandbox mode; live credentials need live mode."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        except DatabaseError:
            logger.exception("Could not save the PayPal order.")
            return Response(
                {
                    "code": "paypal_order_persistence_failed",
                    "detail": "The payment could not be safely started. Please retry later.",
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except (ValueError, KeyError):
            logger.warning("PayPal returned an invalid order response.")
            return Response({"detail": "PayPal returned an invalid checkout response."}, status=status.HTTP_502_BAD_GATEWAY)

        return Response({"approval_url": approval_url, "amount": str(amount), "currency": "USD", "source_amount": str(source_amount), "source_currency": source_currency}, status=status.HTTP_201_CREATED)


class PayPalCaptureOrderView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "paypal_checkout"

    def post(self, request):
        order_id = request.data.get("order_id")
        if not isinstance(order_id, str) or len(order_id) > 64:
            return Response({"detail": "PayPal order ID is invalid."}, status=status.HTTP_400_BAD_REQUEST)
        payment = PayPalPayment.objects.filter(user=request.user, paypal_order_id=order_id).first()
        if payment is None:
            return Response({"detail": "This PayPal order was not found for your account."}, status=status.HTTP_404_NOT_FOUND)
        if payment.status == "completed":
            return Response({"status": "completed", "detail": "Payment received."})
        try:
            token = _paypal_token()
            response = requests.post(
                f"{_paypal_base_url()}/v2/checkout/orders/{quote(order_id, safe='')}/capture",
                headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json", "PayPal-Request-Id": f"capture-{order_id}"},
                json={}, timeout=TIMEOUT,
            )
            response.raise_for_status()
            body = response.json()
            capture = body["purchase_units"][0]["payments"]["captures"][0]
            captured_amount = Decimal(capture["amount"]["value"])
            if body.get("status") != "COMPLETED" or capture.get("status") != "COMPLETED" or capture["amount"]["currency_code"] != payment.currency or captured_amount != payment.amount:
                logger.warning("PayPal capture did not match the stored order amount.")
                return Response({"detail": "PayPal could not confirm the expected payment amount."}, status=status.HTTP_409_CONFLICT)
            with transaction.atomic():
                payment.status = "completed"
                payment.capture_id = capture.get("id", "")
                payment.save(update_fields=["status", "capture_id", "updated_at"])
        except requests.RequestException:
            logger.warning("PayPal capture request failed.")
            return Response({"detail": "Payment confirmation could not be checked. Please retry."}, status=status.HTTP_502_BAD_GATEWAY)
        except (KeyError, IndexError, InvalidOperation, ValueError):
            logger.warning("PayPal returned an invalid capture response.")
            return Response({"detail": "PayPal returned an invalid payment confirmation."}, status=status.HTTP_502_BAD_GATEWAY)
        return Response({"status": "completed", "detail": "Payment received."})
