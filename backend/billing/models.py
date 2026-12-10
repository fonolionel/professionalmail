from django.conf import settings
from django.db import models
from catalogue.models import ProductVersion


class PayPalPayment(models.Model):
    STATUS_CHOICES = [("created", "Created"), ("completed", "Completed"), ("failed", "Failed")]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    paypal_order_id = models.CharField(max_length=64, unique=True)
    purchase_type = models.CharField(max_length=20)
    sku = models.CharField(max_length=40, blank=True)
    product_version = models.ForeignKey(ProductVersion, null=True, blank=True, on_delete=models.SET_NULL)
    description = models.CharField(max_length=255)
    domains = models.JSONField(default=list, blank=True)
    source_amount = models.DecimalField(max_digits=14, decimal_places=2)
    source_currency = models.CharField(max_length=3)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3, default="USD")
    exchange_rate = models.DecimalField(max_digits=18, decimal_places=10, null=True, blank=True)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default="created")
    capture_id = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("-created_at",)
