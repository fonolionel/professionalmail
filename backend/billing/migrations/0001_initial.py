import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("catalogue", "0002_productversion_pricing_model_and_more"),
    ]
    operations = [
        migrations.CreateModel(
            name="PayPalPayment",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("paypal_order_id", models.CharField(max_length=64, unique=True)),
                ("purchase_type", models.CharField(max_length=20)),
                ("sku", models.CharField(blank=True, max_length=40)),
                ("product_version", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to="catalogue.productversion")),
                ("description", models.CharField(max_length=255)),
                ("domains", models.JSONField(blank=True, default=list)),
                ("source_amount", models.DecimalField(decimal_places=2, max_digits=14)),
                ("source_currency", models.CharField(max_length=3)),
                ("amount", models.DecimalField(decimal_places=2, max_digits=14)),
                ("currency", models.CharField(default="USD", max_length=3)),
                ("exchange_rate", models.DecimalField(blank=True, decimal_places=10, max_digits=18, null=True)),
                ("status", models.CharField(choices=[("created", "Created"), ("completed", "Completed"), ("failed", "Failed")], default="created", max_length=12)),
                ("capture_id", models.CharField(blank=True, max_length=64)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ("-created_at",)},
        ),
    ]
