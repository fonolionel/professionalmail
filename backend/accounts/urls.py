from django.urls import path

from .views import (
    AcceptInvitationView,
    AdminDashboardView,
    GoogleLoginView,
    LoginView,
    LogoutView,
    OrganizationDetailView,
    OrganizationInvitationsView,
    OrganizationListView,
    OrganizationMembersView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    ProfileView,
    RegistrationView,
)

app_name = "accounts"

urlpatterns = [
    path("admin/dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("register/", RegistrationView.as_view(), name="register"),
    path("login/", LoginView.as_view(), name="login"),
    path("google/", GoogleLoginView.as_view(), name="google-login"),
    path("password-reset/", PasswordResetRequestView.as_view(), name="password-reset"),
    path(
        "password-reset/confirm/",
        PasswordResetConfirmView.as_view(),
        name="password-reset-confirm",
    ),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", ProfileView.as_view(), name="me"),
    path("organizations/", OrganizationListView.as_view(), name="organization-list"),
    path(
        "organizations/<int:organization_id>/members/",
        OrganizationMembersView.as_view(),
        name="organization-members",
    ),
    path(
        "organizations/<int:organization_id>/",
        OrganizationDetailView.as_view(),
        name="organization-detail",
    ),
    path(
        "organizations/<int:organization_id>/invitations/",
        OrganizationInvitationsView.as_view(),
        name="organization-invitations",
    ),
    path(
        "invitations/<uuid:invitation_token>/accept/",
        AcceptInvitationView.as_view(),
        name="invitation-accept",
    ),
]
