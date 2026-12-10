import smtplib

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Invitation, Membership, Organization, User

class EmailDeliveryError(Exception):
    pass


def _send_email(subject, message, recipient):
    try:
        sent_count = send_mail(
            subject,
            message,
            settings.DEFAULT_FROM_EMAIL,
            [recipient],
            fail_silently=False,
        )
    except (OSError, smtplib.SMTPException) as exc:
        raise EmailDeliveryError from exc
    if sent_count != 1:
        raise EmailDeliveryError("Email backend did not confirm delivery.")


def register_customer(
    *,
    email,
    first_name,
    last_name,
    password,
    organization_name,
    locale="fr",
    phone="",
):
    with transaction.atomic():
        user = User.objects.create_user(
            email=email,
            password=password,
            first_name=first_name.strip(),
            last_name=last_name.strip(),
            locale=locale,
            phone=phone.strip(),
            email_verified=True,
        )
        organization = Organization.objects.create(name=organization_name.strip())
        Membership.objects.create(
            user=user,
            organization=organization,
            role="owner",
        )
    return user


def create_invitation(*, organization, invited_by, email, role):
    email = email.strip().lower()
    with transaction.atomic():
        Organization.objects.select_for_update().get(pk=organization.pk)
        if Membership.objects.filter(
            organization=organization, user__email__iexact=email
        ).exists():
            raise ValidationError(
                {"email": "Cette personne est déjà membre de l'organisation."}
            )
        if Invitation.objects.filter(
            organization=organization,
            email__iexact=email,
            accepted_at__isnull=True,
            expires_at__gt=timezone.now(),
        ).exists():
            raise ValidationError({"email": "Une invitation valide existe déjà."})
        invitation = Invitation.objects.create(
            organization=organization,
            invited_by=invited_by,
            email=email,
            role=role,
        )
        accept_url = (
            f"{settings.FRONTEND_URL.rstrip('/')}/fr/invitations/"
            f"{invitation.token}/accept/"
        )
        _send_email(
            "Invitation à rejoindre une organisation ProfessionalMail",
            (
                f"Vous êtes invité à rejoindre {organization.name}.\n\n"
                f"Connectez-vous puis acceptez l'invitation ici :\n{accept_url}\n\n"
                "Cette invitation expire dans 7 jours."
            ),
            email,
        )
    return invitation


def accept_invitation(*, invitation_token, user):
    with transaction.atomic():
        invitation = (
            Invitation.objects.select_for_update()
            .select_related("organization")
            .filter(token=invitation_token)
            .first()
        )
        if invitation is None or invitation.email.lower() != user.email.lower():
            raise ValidationError({"invitation": "Cette invitation est invalide."})

        existing_membership = Membership.objects.filter(
            organization=invitation.organization,
            user=user,
        ).first()
        if invitation.accepted_at is not None:
            if existing_membership is not None:
                return existing_membership
            raise ValidationError({"invitation": "Cette invitation a déjà été utilisée."})
        if invitation.expires_at <= timezone.now():
            raise ValidationError({"invitation": "Cette invitation a expiré."})
        if existing_membership is not None:
            raise ValidationError({"invitation": "Vous êtes déjà membre de cette organisation."})

        membership = Membership.objects.create(
            organization=invitation.organization,
            user=user,
            role=invitation.role,
        )
        invitation.accepted_at = timezone.now()
        invitation.save(update_fields=["accepted_at"])
    return membership
