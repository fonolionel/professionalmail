from rest_framework.permissions import SAFE_METHODS, BasePermission

from .models import Membership


class IsOrganizationOwnerOrReadOnly(BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return Membership.objects.filter(
            user=request.user,
            organization=obj,
            role="owner",
        ).exists()
