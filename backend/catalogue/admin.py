from django.contrib import admin

from .models import Product, ProductVersion, ServiceFamily


class ProductVersionInline(admin.TabularInline):
    model = ProductVersion
    extra = 0
    readonly_fields = ("created_at", "approved_at")


@admin.register(ServiceFamily)
class ServiceFamilyAdmin(admin.ModelAdmin):
    list_display = ("code", "name_fr", "name_en", "is_active")
    list_filter = ("is_active",)
    search_fields = ("code", "name_fr", "name_en")
    prepopulated_fields = {"code": ("name_en",)}


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("sku", "name_fr", "family", "is_published", "updated_at")
    list_filter = ("family", "is_published")
    search_fields = ("sku", "name_fr", "name_en", "supplier_sku")
    inlines = [ProductVersionInline]


@admin.register(ProductVersion)
class ProductVersionAdmin(admin.ModelAdmin):
    list_display = (
        "product",
        "version",
        "price",
        "currency",
        "billing_term",
        "status",
        "effective_from",
    )
    list_filter = ("status", "currency", "billing_term")
    search_fields = ("product__sku", "product__name_fr", "product__name_en")
    readonly_fields = ("created_at",)
