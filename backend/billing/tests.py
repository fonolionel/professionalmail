from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.db import DatabaseError
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIRequestFactory, force_authenticate

from .paypal import PayPalCreateOrderView
from .views import EmailPlanCheckoutView, SASPAY_CHECKOUT_URL


class PayPalCreateOrderTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = SimpleNamespace(pk=7, is_authenticated=True)

    @override_settings(
        PAYPAL_CLIENT_ID="test-client",
        PAYPAL_CLIENT_SECRET="test-secret",
        PAYPAL_MODE="sandbox",
        FRONTEND_URL="https://professionalmail.example",
    )
    @patch("billing.paypal.PayPalPayment.objects.create", side_effect=DatabaseError)
    @patch("billing.paypal.requests.post")
    @patch("billing.paypal._paypal_token", return_value="test-access-token")
    @patch(
        "billing.paypal._convert_to_usd",
        return_value=(Decimal("22.89"), Decimal("0.0015")),
    )
    @patch(
        "billing.paypal._price_for_purchase",
        return_value=(
            "email",
            "PM-PER-BAS",
            "Personal Basic",
            [],
            Decimal("15000"),
            "XAF",
            None,
            None,
        ),
    )
    def test_database_failure_returns_json_service_error(
        self,
        _price_for_purchase,
        _convert_to_usd,
        _paypal_token,
        post,
        _create_payment,
    ):
        provider_response = Mock()
        provider_response.status_code = 201
        provider_response.json.return_value = {
            "id": "test-order-id",
            "links": [
                {
                    "rel": "approve",
                    "href": "https://www.sandbox.paypal.com/checkoutnow?token=test-order-id",
                }
            ],
        }
        post.return_value = provider_response

        request = self.factory.post(
            "/api/billing/paypal/orders/",
            {"purchase_type": "email", "sku": "PM-PER-BAS"},
            format="json",
        )
        force_authenticate(request, user=self.user)
        response = PayPalCreateOrderView.as_view()(request)

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data["code"], "paypal_order_persistence_failed")


class EmailPlanCheckoutTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = SimpleNamespace(
            pk=7,
            is_authenticated=True,
            email="amina@example.com",
            first_name="Amina",
            last_name="Njoya",
        )

    def post_checkout(self, data, authenticated=True):
        request = self.factory.post(
            "/api/billing/email/checkout/",
            data,
            format="json",
        )
        if authenticated:
            force_authenticate(request, user=self.user)
        return EmailPlanCheckoutView.as_view()(request)

    @override_settings(
        SASPAY_API_KEY="test-api-key",
        FRONTEND_URL="https://professionalmail.example",
    )
    @patch("billing.views.requests.post")
    def test_creates_hosted_checkout_with_server_controlled_plan_price(
        self,
        post,
    ):
        provider_response = Mock()
        provider_response.ok = True
        provider_response.json.return_value = {
            "data": {"checkout_url": "https://pay.saspay.me/checkout/test"}
        }
        post.return_value = provider_response

        response = self.post_checkout({"sku": "PM-PER-BAS"})

        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.data,
            {"checkout_url": "https://pay.saspay.me/checkout/test",
             "amount": "15000.00", "currency": "XAF"},
        )
        post.assert_called_once_with(
            SASPAY_CHECKOUT_URL,
            json={
                "amount": "15000.00",
                "currency": "XAF",
                "country": "CM",
                "description": "Annual professional email plan: Personal Basic (PM-PER-BAS)",
                "customer_email": "amina@example.com",
                "customer_name": "Amina Njoya",
                "return_url": (
                    "https://professionalmail.example/offers/email?payment=return"
                ),
            },
            headers={
                "Authorization": "Bearer test-api-key",
                "Content-Type": "application/json",
            },
            timeout=(3, 15),
        )

    @override_settings(SASPAY_API_KEY="test-api-key")
    @patch("billing.views.requests.post")
    def test_rejects_unknown_plan_without_calling_provider(self, post):
        response = self.post_checkout({"sku": "CUSTOM-PRICE"})

        self.assertEqual(response.status_code, 400)
        post.assert_not_called()

    @override_settings(SASPAY_API_KEY="")
    @patch("billing.views.requests.post")
    def test_reports_missing_saspay_configuration(self, post):
        response = self.post_checkout({"sku": "PM-PER-BAS"})

        self.assertEqual(response.status_code, 503)
        post.assert_not_called()

    @override_settings(SASPAY_API_KEY="test-api-key")
    @patch("billing.views.requests.post")
    def test_requires_an_authenticated_customer(self, post):
        response = self.post_checkout(
            {"sku": "PM-PER-BAS"},
            authenticated=False,
        )

        self.assertEqual(response.status_code, 401)
        post.assert_not_called()

    @override_settings(SASPAY_API_KEY="test-api-key")
    @patch("billing.views.requests.post")
    def test_rejects_non_saspay_checkout_urls(self, post):
        provider_response = Mock()
        provider_response.ok = True
        provider_response.json.return_value = {
            "data": {"checkout_url": "https://example.com/fake-checkout"}
        }
        post.return_value = provider_response

        response = self.post_checkout({"sku": "PM-PER-BAS"})

        self.assertEqual(response.status_code, 502)
