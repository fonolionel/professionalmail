from django.urls import path

from .views import (
    AdminApproveProductView,
    AdminProductDetailView,
    AdminProductListView,
    AdminServiceFamilyListView,
    PublicProductListView,
)

app_name = "catalogue"

urlpatterns = [
    path("admin/families/", AdminServiceFamilyListView.as_view(), name="admin-families"),
    path("admin/products/", AdminProductListView.as_view(), name="admin-products"),
    path(
        "admin/products/<int:pk>/approve/",
        AdminApproveProductView.as_view(),
        name="admin-product-approve",
    ),
    path(
        "admin/products/<int:pk>/",
        AdminProductDetailView.as_view(),
        name="admin-product-detail",
    ),
    path("products/", PublicProductListView.as_view(), name="public-products"),
]
