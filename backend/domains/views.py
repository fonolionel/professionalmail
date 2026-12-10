import logging
import re
import uuid
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

import requests
from django.conf import settings

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .serializers import DomainSearchRequestSerializer
from .services import (
    DomainSearchInputError,
    DomainSearchProviderError,
    DomainSearchProviderRateLimit,
    DomainSearchProviderTimeout,
    get_supported_tlds,
    search_domains,
)


logger = logging.getLogger(__name__)
SASPAY_CHECKOUT_URL = "https://api.saspay.me/api/v1/checkout-sessions/"
DOMAIN_PRICE_MARKUP = Decimal("1.15")
DOMAIN_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$")


class DomainSearchView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "domain_search"

    def post(self, request):
        serializer = DomainSearchRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(
                {"code": "invalid_input", "detail": "The search request is invalid."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            results = search_domains(
                serializer.validated_data["query"],
                serializer.validated_data["extensions"],
            )
        except DomainSearchInputError:
            return Response(
                {"code": "invalid_input", "detail": "Enter a valid name and extensions."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except DomainSearchProviderRateLimit:
            return Response(
                {"code": "provider_rate_limited", "detail": "Please retry shortly."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except DomainSearchProviderTimeout:
            return Response(
                {"code": "provider_timeout", "detail": "The domain provider timed out."},
                status=status.HTTP_504_GATEWAY_TIMEOUT,
            )
        except DomainSearchProviderError:
            logger.warning("Vercel domain search failed.")
            return Response(
                {"code": "provider_error", "detail": "Domain search is temporarily unavailable."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response({"results": results})


class SupportedTldsView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "domain_tlds"

    def get(self, request):
        try:
            extensions = get_supported_tlds()
        except DomainSearchProviderRateLimit:
            return Response(
                {"code": "provider_rate_limited", "detail": "Please retry shortly."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except DomainSearchProviderTimeout:
            return Response(
                {"code": "provider_timeout", "detail": "The domain provider timed out."},
                status=status.HTTP_504_GATEWAY_TIMEOUT,
            )
        except DomainSearchProviderError:
            logger.warning("Vercel supported-TLD request failed.")
            return Response(
                {"code": "provider_error", "detail": "Domain extensions are temporarily unavailable."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response({"extensions": extensions})


class DomainCheckoutView(APIView):
    """Recheck a domain cart and create a hosted SasPay checkout session."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "domain_checkout"

    def post(self, request):
        api_key = getattr(settings, "SASPAY_API_KEY", "")
        if not api_key:
            return Response(
                {"detail": "Domain payments are not configured."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        domains = request.data.get("domains")
        if (
            not isinstance(domains, list)
            or not domains
            or len(domains) > 20
            or any(not isinstance(domain, str) for domain in domains)
        ):
            return Response(
                {"detail": "Select between 1 and 20 domains."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            supported_extensions = get_supported_tlds()
            normalized = []
            for candidate in domains:
                domain = candidate.strip().lower()
                if not DOMAIN_PATTERN.fullmatch(domain):
                    raise DomainSearchInputError
                extension = next(
                    (tld for tld in sorted(supported_extensions, key=len, reverse=True)
                     if domain.endswith(tld)),
                    None,
                )
                if not extension or domain == extension[1:]:
                    raise DomainSearchInputError
                base = domain[:-len(extension)]
                if "." in base:
                    raise DomainSearchInputError
                if domain not in normalized:
                    normalized.append(domain)

            results = []
            for domain in normalized:
                extension = next(
                    tld for tld in sorted(supported_extensions, key=len, reverse=True)
                    if domain.endswith(tld)
                )
                result = search_domains(domain[:-len(extension)], [extension])[0]
                if not result["available"] or result["price"] is None:
                    return Response(
                        {"detail": f"{domain} is no longer available at the displayed price."},
                        status=status.HTTP_409_CONFLICT,
                    )
                results.append(result)
        except DomainSearchInputError:
            return Response(
                {"detail": "One or more domains are invalid or unsupported."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except DomainSearchProviderRateLimit:
            return Response(
                {"detail": "Domain search is temporarily rate-limited."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except DomainSearchProviderTimeout:
            return Response(
                {"detail": "The domain provider timed out."},
                status=status.HTTP_504_GATEWAY_TIMEOUT,
            )
        except DomainSearchProviderError:
            logger.warning("Domain checkout availability check failed.")
            return Response(
                {"detail": "Domain availability could not be confirmed."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        amount = sum(
            (Decimal(str(item["price"])) * DOMAIN_PRICE_MARKUP for item in results),
            Decimal("0"),
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if amount <= 0:
            return Response(
                {"detail": "The checkout amount is invalid."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = request.user
        customer_name = " ".join(
            part for part in [user.first_name, user.last_name] if part
        ) or user.email
        return_url = f"{settings.FRONTEND_URL.rstrip('/')}/offers/domain?payment=return"
        payload = {
            "amount": str(amount),
            "currency": "USD",
            "description": "Domain registration: " + ", ".join(item["domain"] for item in results),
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
                    "Idempotency-Key": str(uuid.uuid4()),
                },
                timeout=(3, 15),
            )
            response.raise_for_status()
            body = response.json()
            data = body.get("data", {}) if isinstance(body, dict) else {}
            checkout_url = data.get("checkout_url")
            if not isinstance(checkout_url, str) or not checkout_url.startswith("https://"):
                raise ValueError("SasPay did not return a secure checkout URL.")
        except (requests.RequestException, ValueError, InvalidOperation):
            logger.warning("SasPay checkout session creation failed.")
            return Response(
                {"detail": "Payment could not be started. Please try again."},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        return Response({"checkout_url": checkout_url, "amount": str(amount), "currency": "USD"})
