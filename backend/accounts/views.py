import logging
import secrets
from datetime import datetime

from django.conf import settings
from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.timezone import localtime
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
from rest_framework import serializers, status
from rest_framework.authtoken.models import Token
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Invitation, Membership, Organization
from .permissions import IsOrganizationOwnerOrReadOnly
from .serializers import (
    InvitationSerializer,
    LoginSerializer,
    OrganizationMembershipSerializer,
    OrganizationMemberSerializer,
    OrganizationSerializer,
    PasswordResetConfirmSerializer,
    RegistrationSerializer,
    UserProfileSerializer,
    accept_invitation_for_user,
)
from .services import EmailDeliveryError
from catalogue.models import Product, ProductVersion, ServiceFamily

logger = logging.getLogger(__name__)
User = get_user_model()


class AdminDashboardView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        now = timezone.localtime()
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        month_index = now.year * 12 + now.month - 1
        first_month_index = month_index - 5
        first_month = datetime(
            first_month_index // 12,
            first_month_index % 12 + 1,
            1,
            tzinfo=now.tzinfo,
        )
        monthly_counts = {}
        for joined_at in User.objects.filter(
            date_joined__gte=first_month
        ).values_list("date_joined", flat=True):
            month_key = localtime(joined_at).strftime("%Y-%m")
            monthly_counts[month_key] = monthly_counts.get(month_key, 0) + 1
        monthly_users = []
        for offset in range(6):
            current_index = first_month_index + offset
            month = datetime(
                current_index // 12,
                current_index % 12 + 1,
                1,
                tzinfo=now.tzinfo,
            )
            key = month.strftime("%Y-%m")
            monthly_users.append(
                {
                    "month": key,
                    "label": month.strftime("%b"),
                    "count": monthly_counts.get(key, 0),
                }
            )

        recent_users = User.objects.order_by("-date_joined")[:5]
        return Response(
            {
                "users": {
                    "total": User.objects.count(),
                    "new_this_month": User.objects.filter(
                        date_joined__gte=month_start
                    ).count(),
                    "monthly": monthly_users,
                    "recent": [
                        {
                            "id": user.pk,
                            "name": f"{user.first_name} {user.last_name}".strip()
                            or user.email,
                            "email": user.email,
                            "date_joined": user.date_joined,
                        }
                        for user in recent_users
                    ],
                },
                "organizations": Organization.objects.count(),
                "catalogue": {
                    "families": ServiceFamily.objects.count(),
                    "products": Product.objects.count(),
                    "published_products": Product.objects.filter(
                        is_published=True,
                        family__is_active=True,
                        versions__status="approved",
                        versions__effective_from__lte=timezone.localdate(),
                    ).distinct().count(),
                    "draft_products": Product.objects.exclude(
                        is_published=True,
                        family__is_active=True,
                        versions__status="approved",
                        versions__effective_from__lte=timezone.localdate(),
                    ).distinct().count(),
                    "approved_versions": ProductVersion.objects.filter(
                        status="approved"
                    ).count(),
                },
                "payments": {"available": False},
                "subscriptions": {"available": False},
            }
        )


class RegistrationView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "account_register"

    def post(self, request):
        serializer = RegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        membership = user.memberships.select_related("organization").get()
        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user": UserProfileSerializer(user).data,
                "organization": OrganizationSerializer(membership.organization).data,
                "message": "Compte créé et connecté.",
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "account_login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user": UserProfileSerializer(user).data,
            }
        )


class GoogleLoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "account_login"

    def post(self, request):
        if not settings.GOOGLE_CLIENT_ID:
            return Response(
                {"detail": "Google sign-in is not configured on this server."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        credential = request.data.get("credential")
        if not isinstance(credential, str) or not credential:
            raise ValidationError({"credential": "A Google credential is required."})

        try:
            claims = id_token.verify_oauth2_token(
                credential,
                GoogleRequest(),
                audience=settings.GOOGLE_CLIENT_ID,
            )
        except ValueError as exc:
            raise ValidationError({"credential": "The Google credential is invalid or expired."}) from exc
        except Exception as exc:
            logger.exception("Could not verify Google sign-in credential.")
            return Response(
                {"detail": "Google sign-in could not be verified. Please try again."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        email = str(claims.get("email", "")).strip().lower()
        subject = claims.get("sub")
        if not email or not subject or claims.get("email_verified") is not True:
            raise ValidationError({"credential": "Google did not provide a verified email address."})

        with transaction.atomic():
            user = User.objects.select_for_update().filter(google_sub=subject).first()
            if user is None:
                user = User.objects.select_for_update().filter(email__iexact=email).first()
                if user is not None:
                    if user.google_sub and user.google_sub != subject:
                        raise ValidationError(
                            {"credential": "This account is linked to a different Google account."}
                        )
                    user.google_sub = subject
                    user.email_verified = True
                    user.save(update_fields=["google_sub", "email_verified"])
                else:
                    full_name = str(claims.get("name", "")).strip()
                    first_name = str(claims.get("given_name", "")).strip()
                    last_name = str(claims.get("family_name", "")).strip()
                    if not first_name and full_name:
                        first_name = full_name.split()[0]
                    if not last_name and len(full_name.split()) > 1:
                        last_name = " ".join(full_name.split()[1:])
                    first_name = (first_name or email.split("@", 1)[0])[:100]
                    last_name = last_name[:100]

                    user = User.objects.create_user(
                        email=email,
                        password=secrets.token_urlsafe(32),
                        first_name=first_name,
                        last_name=last_name,
                        locale="fr",
                        email_verified=True,
                        google_sub=subject,
                    )
                    organization_name = (full_name or first_name)[:200]
                    organization = Organization.objects.create(name=organization_name)
                    Membership.objects.create(
                        user=user,
                        organization=organization,
                        role="owner",
                    )

            if not user.is_active:
                raise ValidationError({"credential": "This account is disabled."})

        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                "token": token.key,
                "user": UserProfileSerializer(user).data,
            }
        )


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "account_password_reset"

    def post(self, request):
        email = serializers.EmailField().run_validation(request.data.get("email", ""))
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        reset_url = None

        if user is not None:
            uid = urlsafe_base64_encode(str(user.pk).encode("utf-8"))
            token = default_token_generator.make_token(user)
            locale = user.locale if user.locale in {"fr", "en"} else "fr"
            reset_url = (
                f"{settings.FRONTEND_URL.rstrip('/')}/{locale}/reset-password/"
                f"?uid={uid}&token={token}"
            )
            if locale == "en":
                subject = "Reset your ProfessionalMail password"
                message = (
                    f"Use this link to set a new password for your ProfessionalMail account:\n\n"
                    f"{reset_url}\n\n"
                    "This link expires in one hour. If you did not request this, "
                    "you can ignore this email.\n\n"
                    "For accounts created with Google, this sets a ProfessionalMail "
                    "password; it does not change your Google password."
                )
            else:
                subject = "Réinitialisez votre mot de passe ProfessionalMail"
                message = (
                    "Utilisez ce lien pour définir un nouveau mot de passe pour "
                    "votre compte ProfessionalMail :\n\n"
                    f"{reset_url}\n\n"
                    "Ce lien expire dans une heure. Si vous n'êtes pas à l'origine "
                    "de cette demande, ignorez cet e-mail.\n\n"
                    "Pour les comptes créés avec Google, cela définit un mot de passe "
                    "ProfessionalMail sans modifier le mot de passe Google."
                )
            try:
                send_mail(subject, message, settings.DEFAULT_FROM_EMAIL, [user.email])
            except Exception:
                logger.exception("Password reset email could not be sent.")

        response_data = {
            "detail": (
                "If an active account uses that email address, a password reset "
                "link has been sent."
            )
        }
        local_host = request.get_host().lower().split(":", 1)[0]
        if (
            settings.LOCAL_PASSWORD_RESET_LINKS
            and local_host in {"localhost", "127.0.0.1"}
            and reset_url
        ):
            response_data["debug_reset_url"] = reset_url
        return Response(response_data, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "account_password_reset"

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            user_id = force_str(urlsafe_base64_decode(data["uid"]))
        except (TypeError, ValueError, OverflowError):
            raise ValidationError({"token": "This password reset link is invalid or expired."})

        user = User.objects.filter(pk=user_id, is_active=True).first()
        if user is None or not default_token_generator.check_token(user, data["token"]):
            raise ValidationError({"token": "This password reset link is invalid or expired."})

        try:
            password_validation.validate_password(data["new_password"], user=user)
        except DjangoValidationError as exc:
            raise ValidationError({"new_password": exc.messages}) from exc

        user.set_password(data["new_password"])
        user.save(update_fields=["password"])
        Token.objects.filter(user=user).delete()
        return Response(
            {"detail": "Your password has been reset. You can now sign in."},
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        request.auth.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserProfileSerializer(request.user).data)

    def patch(self, request):
        serializer = UserProfileSerializer(
            request.user,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class OrganizationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        memberships = (
            Membership.objects.filter(user=request.user)
            .select_related("organization")
            .order_by("organization__name")
        )
        return Response(OrganizationMembershipSerializer(memberships, many=True).data)


class OrganizationMembersView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, organization_id):
        membership = get_object_or_404(
            Membership.objects.select_related("organization"),
            user=request.user,
            organization_id=organization_id,
        )
        members = (
            Membership.objects.filter(organization=membership.organization)
            .select_related("user")
            .order_by("created_at")
        )
        return Response(OrganizationMemberSerializer(members, many=True).data)


class OrganizationDetailView(APIView):
    permission_classes = [IsAuthenticated, IsOrganizationOwnerOrReadOnly]

    def get_object(self, request, organization_id):
        organization = get_object_or_404(
            Organization.objects.filter(memberships__user=request.user),
            pk=organization_id,
        )
        self.check_object_permissions(request, organization)
        return organization

    def get(self, request, organization_id):
        organization = self.get_object(request, organization_id)
        return Response(OrganizationSerializer(organization).data)

    def patch(self, request, organization_id):
        organization = self.get_object(request, organization_id)
        serializer = OrganizationSerializer(
            organization,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class OrganizationInvitationsView(APIView):
    permission_classes = [IsAuthenticated]

    def get_organization_membership(self, request, organization_id):
        return get_object_or_404(
            Membership.objects.select_related("organization"),
            user=request.user,
            organization_id=organization_id,
        )

    def get(self, request, organization_id):
        membership = self.get_organization_membership(request, organization_id)
        invitations = Invitation.objects.filter(
            organization=membership.organization
        ).order_by("-created_at")
        return Response(InvitationSerializer(invitations, many=True).data)

    def post(self, request, organization_id):
        membership = self.get_organization_membership(request, organization_id)
        if membership.role not in {"owner", "tech_admin"}:
            raise PermissionDenied(
                "Seul un propriétaire ou un administrateur technique peut inviter des membres."
            )
        serializer = InvitationSerializer(
            data=request.data,
            context={
                "organization": membership.organization,
                "request": request,
            },
        )
        serializer.is_valid(raise_exception=True)
        try:
            invitation = serializer.save()
        except EmailDeliveryError:
            logger.warning("Invitation email delivery failed.")
            return Response(
                {
                    "detail": (
                        "L'invitation n'a pas pu être créée, car l'e-mail "
                        "n'a pas été envoyé."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(
            InvitationSerializer(invitation).data,
            status=status.HTTP_201_CREATED,
        )


class AcceptInvitationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, invitation_token):
        membership = accept_invitation_for_user(invitation_token, request.user)
        return Response(
            OrganizationMembershipSerializer(membership).data,
            status=status.HTTP_200_OK,
        )
