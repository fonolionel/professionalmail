from django.conf import settings
from django.db import models


MONEY = {"max_digits": 14, "decimal_places": 0}


class ServiceFamily(models.Model):
    code = models.SlugField(max_length=40, unique=True)
    name_fr = models.CharField(max_length=120)
    name_en = models.CharField(max_length=120)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = "service families"
        ordering = ("name_fr",)

    def __str__(self):
        return self.name_fr


class Product(models.Model):
    sku = models.CharField(max_length=40, unique=True)
    family = models.ForeignKey(
        ServiceFamily,
        on_delete=models.PROTECT,
        related_name="products",
    )
    name_fr = models.CharField(max_length=150)
    name_en = models.CharField(max_length=150)
    description_fr = models.TextField(blank=True)
    description_en = models.TextField(blank=True)
    supplier = models.CharField(max_length=40, blank=True)
    supplier_sku = models.CharField(max_length=80, blank=True)
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("family__name_fr", "sku")

    def __str__(self):
        return f"{self.sku} - {self.name_fr}"


class ProductVersion(models.Model):
    TERMS = [("monthly", "Monthly"), ("annual", "Annual")]
    STATUSES = [
        ("draft", "Draft"),
        ("approved", "Approved"),
        ("archived", "Archived"),
    ]

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="versions",
    )
    version = models.PositiveIntegerField(default=1)
    currency = models.CharField(max_length=3, default="XAF")
    billing_term = models.CharField(max_length=10, choices=TERMS, default="annual")
    setup_fee = models.DecimalField(default=0, **MONEY)
    price = models.DecimalField(**MONEY)
    renewal_price = models.DecimalField(**MONEY)
    tax_included = models.BooleanField(default=True)
    entitlements = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=10, choices=STATUSES, default="draft")
    effective_from = models.DateField(null=True, blank=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_versions",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["product", "version"],
                name="unique_product_version",
            )
        ]
        ordering = ("-effective_from", "-version")

    def __str__(self):
        return f"{self.product.sku} v{self.version} ({self.status})"
