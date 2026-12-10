from unittest.mock import patch

import requests
from django.test import SimpleTestCase
from rest_framework import status
from rest_framework.test import APIClient

from .services import VERCEL_DOMAIN_SEARCH_URL


class DomainSearchApiTests(SimpleTestCase):
    url = "/api/domains/search/"

    def setUp(self):
        self.client = APIClient()
        supported_tlds = patch(
            "domains.services.get_supported_tlds",
            return_value=[".com", ".net", ".org", ".io", ".co", ".br.com"],
        )
        supported_tlds.start()
        self.addCleanup(supported_tlds.stop)

    @patch("domains.services.requests.post")
    def test_search_returns_provider_availability_and_usd_prices(self, provider_post):
        provider_post.return_value.status_code = 200
        provider_post.return_value.ok = True
        provider_post.return_value.json.return_value = {
            "results": [
                {"domain": "materio.com", "available": False},
                {
                    "domain": "materio.net",
                    "available": True,
                    "years": 1,
                    "price": 12,
                    "renewalPrice": 15,
                },
            ]
        }

        response = self.client.post(
            self.url,
            {"query": "materio.com", "extensions": [".com", ".net"]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["results"],
            [
                {
                    "domain": "materio.com",
                    "available": False,
                    "years": None,
                    "price": None,
                    "renewalPrice": None,
                    "currency": "USD",
                },
                {
                    "domain": "materio.net",
                    "available": True,
                    "years": 1,
                    "price": 12,
                    "renewalPrice": 15,
                    "currency": "USD",
                },
            ],
        )
        provider_post.assert_called_once_with(
            VERCEL_DOMAIN_SEARCH_URL,
            json={"domains": ["materio.com", "materio.net"]},
            headers={"Accept": "application/json"},
            timeout=(3, 12),
        )

    @patch("domains.services.requests.post")
    def test_search_normalizes_domain_and_deduplicates_extensions(self, provider_post):
        provider_post.return_value.status_code = 200
        provider_post.return_value.ok = True
        provider_post.return_value.json.return_value = {
            "results": [
                {"domain": "materio.com", "available": False},
                {"domain": "materio.net", "available": False},
            ]
        }

        response = self.client.post(
            self.url,
            {"query": " Materio.COM ", "extensions": [".COM", ".net", ".com"]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        provider_post.assert_called_once()
        self.assertEqual(
            provider_post.call_args.kwargs["json"],
            {"domains": ["materio.com", "materio.net"]},
        )

    @patch("domains.services.requests.post")
    def test_invalid_domain_input_does_not_call_provider(self, provider_post):
        response = self.client.post(
            self.url,
            {"query": "not a domain", "extensions": [".com"]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"], "invalid_input")
        provider_post.assert_not_called()

    @patch("domains.services.requests.post")
    def test_provider_timeout_returns_gateway_timeout(self, provider_post):
        provider_post.side_effect = requests.Timeout

        response = self.client.post(
            self.url,
            {"query": "materio", "extensions": [".com"]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_504_GATEWAY_TIMEOUT)
        self.assertEqual(response.data["code"], "provider_timeout")

    @patch("domains.services.requests.post")
    def test_provider_rate_limit_is_reported_without_provider_details(self, provider_post):
        provider_post.return_value.status_code = 429
        provider_post.return_value.ok = False

        response = self.client.post(
            self.url,
            {"query": "materio", "extensions": [".com"]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(response.data["code"], "provider_rate_limited")

    @patch("domains.services.requests.post")
    def test_mismatched_provider_result_is_rejected(self, provider_post):
        provider_post.return_value.status_code = 200
        provider_post.return_value.ok = True
        provider_post.return_value.json.return_value = {
            "results": [{"domain": "other.com", "available": True, "price": 12}]
        }

        response = self.client.post(
            self.url,
            {"query": "materio", "extensions": [".com"]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(response.data["code"], "provider_error")

    @patch("domains.services.requests.post")
    @patch(
        "domains.services.get_supported_tlds",
        return_value=[".br.com"],
    )
    def test_search_supports_multilevel_tlds(self, supported_tlds, provider_post):
        provider_post.return_value.status_code = 200
        provider_post.return_value.ok = True
        provider_post.return_value.json.return_value = {
            "results": [{"domain": "materio.br.com", "available": True, "price": 13}]
        }

        response = self.client.post(
            self.url,
            {"query": "materio.br.com", "extensions": [".br.com"]},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["results"][0]["domain"], "materio.br.com")
        self.assertEqual(
            provider_post.call_args.kwargs["json"],
            {"domains": ["materio.br.com"]},
        )

    @patch("domains.services.requests.post")
    @patch("domains.services.get_supported_tlds")
    def test_search_splits_all_extensions_into_provider_batches(
        self,
        supported_tlds,
        provider_post,
    ):
        extensions = [f".tld{index}" for index in range(201)]
        supported_tlds.return_value = extensions
        first_response = type("ProviderResponse", (), {})()
        first_response.status_code = 200
        first_response.ok = True
        first_response.json = lambda: {
            "results": [
                {"domain": f"materio.tld{index}", "available": False}
                for index in range(200)
            ]
        }
        second_response = type("ProviderResponse", (), {})()
        second_response.status_code = 200
        second_response.ok = True
        second_response.json = lambda: {
            "results": [{"domain": "materio.tld200", "available": True, "price": 10}]
        }
        provider_post.side_effect = [first_response, second_response]

        response = self.client.post(
            self.url,
            {"query": "materio", "extensions": extensions},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 201)
        self.assertEqual(provider_post.call_count, 2)
        self.assertEqual(len(provider_post.call_args_list[0].kwargs["json"]["domains"]), 200)
        self.assertEqual(len(provider_post.call_args_list[1].kwargs["json"]["domains"]), 1)

    @patch("domains.views.get_supported_tlds", return_value=[".com", ".br.com"])
    def test_supported_tld_endpoint_returns_provider_extensions(self, get_tlds):
        response = self.client.get("/api/domains/tlds/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["extensions"], [".com", ".br.com"])
