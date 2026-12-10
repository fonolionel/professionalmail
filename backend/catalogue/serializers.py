from rest_framework import serializers
from django.db import transaction
from django.utils import timezone

from .models import Product, ProductVersion, ServiceFamily


UNSET = object()


class AdminServiceFamilySerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceFamily
        fields = ("id", "code", "name_fr", "name_en", "is_active")


class AdminProductSerializer(serializers.ModelSerializer):
    family_id = serializers.PrimaryKeyRelatedField(
        queryset=ServiceFamily.objects.all(),
        source="family",
    )
    family_name_fr = serializers.CharField(source="family.name_fr", read_only=True)
    family_name_en = serializers.CharField(source="family.name_en", read_only=True)
    price = serializers.DecimalField(
        max_digits=14,
        decimal_places=0,
        min_value=0,
        write_only=True,
    )
    renewal_price = serializers.DecimalField(
        max_digits=14,
        decimal_places=0,
        min_value=0,
        write_only=True,
    )
    billing_term = serializers.ChoiceField(
        choices=ProductVersion.TERMS,
        write_only=True,
        default="annual",
    )
    latest_version_price = serializers.SerializerMethodField()
    latest_version_renewal_price = serializers.SerializerMethodField()
    latest_version_billing_term = serializers.SerializerMethodField()
    latest_version_status = serializers.SerializerMethodField()
    is_live = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id",
            "sku",
            "family_id",
            "family_name_fr",
            "family_name_en",
            "price",
            "renewal_price",
            "billing_term",
            "latest_version_price",
            "latest_version_renewal_price",
            "latest_version_billing_term",
            "latest_version_status",
            "is_live",
            "name_fr",
            "name_en",
            "description_fr",
            "description_en",
            "supplier",
            "is_published",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "created_at",
            "updated_at",
            "latest_version_price",
            "latest_version_renewal_price",
            "latest_version_billing_term",
            "latest_version_status",
            "is_live",
        )

    def _latest_version(self, product):
        versions = getattr(product, "admin_versions", None)
        if versions is not None:
            return versions[0] if versions else None
        return product.versions.order_by("-version").first()

    def get_latest_version_price(self, product):
        version = self._latest_version(product)
        return str(version.price) if version else None

    def get_latest_version_renewal_price(self, product):
        version = self._latest_version(product)
        return str(version.renewal_price) if version else None

    def get_latest_version_billing_term(self, product):
        version = self._latest_version(product)
        return version.billing_term if version else None

    def get_latest_version_status(self, product):
        version = self._latest_version(product)
        return version.status if version else None

    def get_is_live(self, product):
        today = timezone.localdate()
        return (
            product.is_published
            and product.family.is_active
            and product.versions.filter(
                status="approved",
                effective_from__lte=today,
            ).exists()
        )

    @transaction.atomic
    def create(self, validated_data):
        price = validated_data.pop("price")
        renewal_price = validated_data.pop("renewal_price")
        billing_term = validated_data.pop("billing_term")
        product = Product.objects.create(**validated_data)
        ProductVersion.objects.create(
            product=product,
            version=1,
            price=price,
            renewal_price=renewal_price,
            billing_term=billing_term,
            status="draft",
            effective_from=timezone.localdate(),
        )
        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        price = validated_data.pop("price", UNSET)
        renewal_price = validated_data.pop("renewal_price", UNSET)
        billing_term = validated_data.pop("billing_term", UNSET)
        price_was_submitted = any(
            value is not UNSET for value in (price, renewal_price, billing_term)
        )

        product = Product.objects.select_for_update().get(pk=instance.pk)
        for field, value in validated_data.items():
            setattr(product, field, value)
        if validated_data:
            product.save()

        if price_was_submitted:
            latest = (
                ProductVersion.objects.select_for_update()
                .filter(product=product)
                .order_by("-version")
                .first()
            )
            current_values = {
                "price": latest.price if latest else 0,
                "renewal_price": latest.renewal_price if latest else 0,
                "billing_term": latest.billing_term if latest else "annual",
            }
            requested_values = {
                "price": price,
                "renewal_price": renewal_price,
                "billing_term": billing_term,
            }
            price_changed = any(
                value is not UNSET and value != current_values[field]
                for field, value in requested_values.items()
            )

            if price_changed and latest is not None and latest.status == "draft":
                version = latest
            elif price_changed:
                version = ProductVersion(
                    product=product,
                    version=(latest.version + 1) if latest else 1,
                    price=current_values["price"],
                    renewal_price=current_values["renewal_price"],
                    billing_term=current_values["billing_term"],
                    effective_from=timezone.localdate(),
                )
            if price_changed:
                if price is not UNSET:
                    version.price = price
                if renewal_price is not UNSET:
                    version.renewal_price = renewal_price
                if billing_term is not UNSET:
                    version.billing_term = billing_term
                version.save()

        if hasattr(instance, "admin_versions"):
            del instance.admin_versions
        instance.refresh_from_db()
        return instance


class PublicServiceFamilySerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceFamily
        fields = ("code", "name_fr", "name_en")


class PublicProductVersionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVersion
        fields = (
            "id",
            "version",
            "currency",
            "billing_term",
            "setup_fee",
            "price",
            "renewal_price",
            "tax_included",
            "entitlements",
        )


class PublicProductSerializer(serializers.ModelSerializer):
    family = PublicServiceFamilySerializer(read_only=True)
    current_version = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = (
            "id",
            "sku",
            "family",
            "name_fr",
            "name_en",
            "description_fr",
            "description_en",
            "current_version",
        )

    def get_current_version(self, product):
        versions = getattr(product, "public_versions", ())
        if not versions:
            return None
        return PublicProductVersionSerializer(versions[0]).data
