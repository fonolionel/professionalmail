from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Product, ProductVersion, ServiceFamily


class PublicCatalogueApiTests(APITestCase):
    def setUp(self):
        self.family = ServiceFamily.objects.create(
            code="email",
            name_fr="E-mail professionnel",
            name_en="Professional email",
        )
        self.product = Product.objects.create(
            sku="EMAIL-TEAM",
            family=self.family,
            name_fr="Pack Équipe",
            name_en="Team pack",
            description_fr="Une offre approuvée.",
            is_published=True,
        )
        admin_user = get_user_model().objects.create_user(
            email="reviewer@example.com",
            password="CorrectHorseBattery9!",
            first_name="Tech",
            last_name="Reviewer",
        )
        self.version = ProductVersion.objects.create(
            product=self.product,
            version=1,
            price=Decimal("25000"),
            renewal_price=Decimal("20000"),
            status="approved",
            effective_from=timezone.localdate(),
            approved_by=admin_user,
            approved_at=timezone.now(),
        )
        self.url = reverse("catalogue:public-products")

    def test_public_catalogue_shows_server_approved_prices(self):
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        item = response.data[0]
        self.assertEqual(item["sku"], "EMAIL-TEAM")
        self.assertEqual(item["current_version"]["price"], "25000")
        self.assertEqual(item["current_version"]["renewal_price"], "20000")

    def test_public_catalogue_excludes_unpublished_draft_and_future_offers(self):
        self.product.is_published = False
        self.product.save(update_fields=["is_published"])

        hidden = Product.objects.create(
            sku="EMAIL-HIDDEN",
            family=self.family,
            name_fr="Brouillon",
            name_en="Draft",
            is_published=True,
        )
        ProductVersion.objects.create(
            product=hidden,
            price=Decimal("1"),
            renewal_price=Decimal("1"),
            status="draft",
            effective_from=timezone.localdate(),
        )
        future = Product.objects.create(
            sku="EMAIL-FUTURE",
            family=self.family,
            name_fr="Offre future",
            name_en="Future offer",
            is_published=True,
        )
        ProductVersion.objects.create(
            product=future,
            price=Decimal("1"),
            renewal_price=Decimal("1"),
            status="approved",
            effective_from=timezone.localdate() + timedelta(days=1),
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])

    def test_catalogue_can_filter_by_service_family(self):
        response = self.client.get(self.url, {"family": "domain"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])

        response = self.client.get(self.url, {"family": "email"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([item["id"] for item in response.data], [self.product.pk])


class AdminCatalogueApiTests(APITestCase):
    def setUp(self):
        self.family = ServiceFamily.objects.create(
            code="email",
            name_fr="E-mail professionnel",
            name_en="Professional email",
        )
        self.admin = get_user_model().objects.create_superuser(
            email="admin@example.com",
            password="SecurePassword123!",
            first_name="Admin",
            last_name="User",
        )
        self.customer = get_user_model().objects.create_user(
            email="customer@example.com",
            password="SecurePassword123!",
            first_name="Customer",
            last_name="User",
        )

    def test_catalogue_management_is_limited_to_staff(self):
        products_url = reverse("catalogue:admin-products")
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get(products_url).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(products_url, {}).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(self.admin)
        response = self.client.post(
            products_url,
            {
                "sku": "EMAIL-STARTER",
                "family_id": self.family.pk,
                "price": "25000",
                "renewal_price": "20000",
                "billing_term": "annual",
                "name_fr": "Pack de démarrage",
                "name_en": "Starter pack",
                "description_fr": "",
                "description_en": "",
                "supplier": "",
                "is_published": False,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["family_name_en"], "Professional email")
        self.assertEqual(response.data["family_name_fr"], "E-mail professionnel")
        self.assertEqual(response.data["latest_version_status"], "draft")
        self.assertEqual(response.data["latest_version_price"], "25000")
        self.assertEqual(response.data["latest_version_renewal_price"], "20000")
        self.assertEqual(response.data["latest_version_billing_term"], "annual")
        self.assertEqual(Product.objects.get(sku="EMAIL-STARTER").family, self.family)
        self.assertEqual(
            ProductVersion.objects.get(product__sku="EMAIL-STARTER").status,
            "draft",
        )

    def test_admin_can_create_service_families(self):
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            reverse("catalogue:admin-families"),
            {
                "code": "hosting",
                "name_fr": "Hébergement",
                "name_en": "Hosting",
                "is_active": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(ServiceFamily.objects.get(code="hosting").name_en, "Hosting")

    def test_staff_can_approve_draft_price_and_publish_from_dashboard_api(self):
        product = Product.objects.create(
            sku="HOST-STARTER",
            family=self.family,
            name_fr="Hébergement de départ",
            name_en="Starter hosting",
        )
        draft = ProductVersion.objects.create(
            product=product,
            version=1,
            price=Decimal("36000"),
            renewal_price=Decimal("30000"),
            status="draft",
        )
        url = reverse("catalogue:admin-product-approve", args=[product.pk])

        self.client.force_authenticate(self.customer)
        denied = self.client.post(url)
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(draft.status, "draft")

        self.client.force_authenticate(self.admin)
        response = self.client.post(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        draft.refresh_from_db()
        product.refresh_from_db()
        self.assertEqual(draft.status, "approved")
        self.assertEqual(draft.approved_by, self.admin)
        self.assertIsNotNone(draft.approved_at)
        self.assertEqual(draft.effective_from, timezone.localdate())
        self.assertTrue(product.is_published)
        self.assertTrue(response.data["is_live"])
        public_response = self.client.get(reverse("catalogue:public-products"))
        self.assertEqual([item["id"] for item in public_response.data], [product.pk])

    def test_approval_endpoint_rejects_products_without_draft_pricing(self):
        product = Product.objects.create(
            sku="HOST-APPROVED",
            family=self.family,
            name_fr="Hébergement approuvé",
            name_en="Approved hosting",
        )
        ProductVersion.objects.create(
            product=product,
            version=1,
            price=Decimal("36000"),
            renewal_price=Decimal("30000"),
            status="approved",
            effective_from=timezone.localdate(),
        )
        self.client.force_authenticate(self.admin)

        response = self.client.post(
            reverse("catalogue:admin-product-approve", args=[product.pk])
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        product.refresh_from_db()
        self.assertFalse(product.is_published)

    def test_staff_can_modify_product_details_and_create_a_new_draft_price(self):
        product = Product.objects.create(
            sku="HOST-ESSENTIAL",
            family=self.family,
            name_fr="Ancien nom",
            name_en="Old name",
            is_published=True,
        )
        approved = ProductVersion.objects.create(
            product=product,
            version=1,
            price=Decimal("36000"),
            renewal_price=Decimal("30000"),
            billing_term="annual",
            status="approved",
            effective_from=timezone.localdate(),
            approved_by=self.admin,
        )
        self.client.force_authenticate(self.admin)

        response = self.client.patch(
            reverse("catalogue:admin-product-detail", args=[product.pk]),
            {
                "name_fr": "Hébergement Essentiel",
                "name_en": "Essential Hosting",
                "price": "40000",
                "renewal_price": "32000",
                "billing_term": "monthly",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        product.refresh_from_db()
        approved.refresh_from_db()
        draft = ProductVersion.objects.get(product=product, version=2)
        self.assertEqual(product.name_en, "Essential Hosting")
        self.assertEqual((approved.price, approved.renewal_price), (Decimal("36000"), Decimal("30000")))
        self.assertEqual(draft.price, Decimal("40000"))
        self.assertEqual(draft.renewal_price, Decimal("32000"))
        self.assertEqual(draft.billing_term, "monthly")
        self.assertEqual(draft.status, "draft")
        self.assertEqual(response.data["latest_version_status"], "draft")
        self.assertEqual(response.data["latest_version_renewal_price"], "32000")
        self.assertEqual(response.data["latest_version_billing_term"], "monthly")
        self.assertTrue(product.is_published)
