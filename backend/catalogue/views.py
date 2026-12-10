from django.db import transaction
from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.generics import (
    ListAPIView,
    ListCreateAPIView,
    RetrieveUpdateDestroyAPIView,
)
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Product, ProductVersion, ServiceFamily
from .serializers import (
    AdminProductSerializer,
    AdminServiceFamilySerializer,
    PublicProductSerializer,
)


class PublicProductListView(ListAPIView):
    serializer_class = PublicProductSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        today = timezone.localdate()
        published_versions = ProductVersion.objects.filter(
            status="approved",
            effective_from__lte=today,
        ).order_by("-effective_from", "-version")
        products = (
            Product.objects.filter(
                is_published=True,
                family__is_active=True,
                versions__status="approved",
                versions__effective_from__lte=today,
            )
            .select_related("family")
            .prefetch_related(
                Prefetch("versions", queryset=published_versions, to_attr="public_versions")
            )
            .distinct()
        )
        family_code = self.request.query_params.get("family")
        if family_code:
            family_codes = [code.strip() for code in family_code.split(",") if code.strip()]
            products = products.filter(family__code__in=family_codes)
        return products


class AdminServiceFamilyListView(ListCreateAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminServiceFamilySerializer
    queryset = ServiceFamily.objects.all()


class AdminProductListView(ListCreateAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminProductSerializer
    queryset = Product.objects.select_related("family").prefetch_related(
        Prefetch(
            "versions",
            queryset=ProductVersion.objects.order_by("-version"),
            to_attr="admin_versions",
        )
    )


class AdminProductDetailView(RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminUser]
    serializer_class = AdminProductSerializer
    queryset = Product.objects.select_related("family").prefetch_related(
        Prefetch(
            "versions",
            queryset=ProductVersion.objects.order_by("-version"),
            to_attr="admin_versions",
        )
    )


class AdminApproveProductView(APIView):
    permission_classes = [IsAdminUser]

    @transaction.atomic
    def post(self, request, pk):
        product = get_object_or_404(
            Product.objects.select_for_update().select_related("family"),
            pk=pk,
        )
        version = (
            ProductVersion.objects.select_for_update()
            .filter(product=product, status="draft")
            .order_by("-version")
            .first()
        )
        if version is None:
            return Response(
                {"detail": "This service has no draft price to approve."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        version.status = "approved"
        version.approved_by = request.user
        version.approved_at = timezone.now()
        if version.effective_from is None:
            version.effective_from = timezone.localdate()
        version.save(
            update_fields=(
                "status",
                "approved_by",
                "approved_at",
                "effective_from",
            )
        )
        product.is_published = True
        product.save(update_fields=("is_published", "updated_at"))
        product.refresh_from_db()

        return Response(AdminProductSerializer(product).data)
