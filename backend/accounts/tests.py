from unittest.mock import patch

from django.urls import reverse
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .models import Invitation, Membership, Organization, User


class AccountApiTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            email="owner@example.com",
            password="CorrectHorseBattery9!",
            first_name="Owner",
            last_name="One",
            email_verified=True,
        )
        self.organization = Organization.objects.create(name="Owner Organization")
        Membership.objects.create(
            user=self.owner,
            organization=self.organization,
            role="owner",
        )
        self.member = User.objects.create_user(
            email="member@example.com",
            password="CorrectHorseBattery9!",
            first_name="Member",
            last_name="Two",
            email_verified=True,
        )
        self.other_organization = Organization.objects.create(name="Other Organization")
        Membership.objects.create(
            user=self.member,
            organization=self.other_organization,
            role="member",
        )

    @patch("accounts.services.send_mail", return_value=1)
    def test_registration_creates_and_logs_in_user_without_sending_email(self, send_mail_mock):
        response = self.client.post(
            reverse("accounts:register"),
            {
                "email": "  New.User@Example.com ",
                "first_name": "New",
                "last_name": "User",
                "password": "CorrectHorseBattery9!",
                "organization_name": "New Organization",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data["token"])
        user = User.objects.get(email="new.user@example.com")
        membership = Membership.objects.get(user=user)
        self.assertTrue(user.email_verified)
        self.assertEqual(membership.role, "owner")
        self.assertEqual(membership.organization.name, "New Organization")
        send_mail_mock.assert_not_called()
        self.assertEqual(Token.objects.get(user=user).key, response.data["token"])

    def test_existing_unverified_user_can_log_in_without_verification(self):
        self.owner.email_verified = False
        self.owner.save(update_fields=["email_verified"])

        response = self.client.post(
            reverse("accounts:login"),
            {"email": self.owner.email, "password": "CorrectHorseBattery9!"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["token"])
        self.assertNotIn("email_verified", response.data["user"])

    def test_user_can_only_list_and_read_member_organizations(self):
        token = Token.objects.create(user=self.owner)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        response = self.client.get(reverse("accounts:organization-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(
            response.data[0]["organization"]["id"],
            self.organization.pk,
        )

        own_response = self.client.get(
            reverse(
                "accounts:organization-detail",
                args=[self.organization.pk],
            )
        )
        other_response = self.client.get(
            reverse(
                "accounts:organization-detail",
                args=[self.other_organization.pk],
            )
        )
        self.assertEqual(own_response.status_code, status.HTTP_200_OK)
        self.assertEqual(other_response.status_code, status.HTTP_404_NOT_FOUND)

    def test_member_list_is_scoped_to_the_requesting_organization(self):
        token = Token.objects.create(user=self.owner)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        own_response = self.client.get(
            reverse(
                "accounts:organization-members",
                args=[self.organization.pk],
            )
        )
        other_response = self.client.get(
            reverse(
                "accounts:organization-members",
                args=[self.other_organization.pk],
            )
        )

        self.assertEqual(own_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(own_response.data), 1)
        self.assertEqual(other_response.status_code, status.HTTP_404_NOT_FOUND)

    def test_only_organization_owner_can_edit_organization(self):
        token = Token.objects.create(user=self.member)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        member_response = self.client.patch(
            reverse(
                "accounts:organization-detail",
                args=[self.other_organization.pk],
            ),
            {"name": "Changed"},
            format="json",
        )
        self.assertEqual(member_response.status_code, status.HTTP_403_FORBIDDEN)

        owner_token = Token.objects.create(user=self.owner)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {owner_token.key}")
        owner_response = self.client.patch(
            reverse(
                "accounts:organization-detail",
                args=[self.organization.pk],
            ),
            {"name": "Changed"},
            format="json",
        )
        self.assertEqual(owner_response.status_code, status.HTTP_200_OK)
        self.assertEqual(owner_response.data["name"], "Changed")

    @patch("accounts.services.send_mail", return_value=1)
    def test_owner_can_invite_and_invited_user_can_accept_once(self, send_mail_mock):
        invitee = User.objects.create_user(
            email="invitee@example.com",
            password="CorrectHorseBattery9!",
            first_name="Invitee",
            last_name="Three",
            email_verified=True,
        )
        token = Token.objects.create(user=self.owner)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        response = self.client.post(
            reverse(
                "accounts:organization-invitations",
                args=[self.organization.pk],
            ),
            {"email": invitee.email, "role": "billing"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        invitation = Invitation.objects.get(email=invitee.email)
        send_mail_mock.assert_called_once()

        invitee_token = Token.objects.create(user=invitee)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {invitee_token.key}")
        accept_url = reverse(
            "accounts:invitation-accept",
            args=[invitation.token],
        )
        accepted = self.client.post(accept_url)
        repeated = self.client.post(accept_url)
        self.assertEqual(accepted.status_code, status.HTTP_200_OK)
        self.assertEqual(repeated.status_code, status.HTTP_200_OK)
        self.assertEqual(
            Membership.objects.filter(
                user=invitee,
                organization=self.organization,
            ).count(),
            1,
        )

    def test_member_cannot_invite_to_an_organization(self):
        token = Token.objects.create(user=self.member)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        response = self.client.post(
            reverse(
                "accounts:organization-invitations",
                args=[self.other_organization.pk],
            ),
            {"email": "new@example.com", "role": "member"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_dashboard_is_staff_only_and_returns_live_totals(self):
        url = reverse("accounts:admin-dashboard")
        self.client.force_authenticate(self.member)
        denied = self.client.get(url)
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        admin = User.objects.create_superuser(
            email="admin@example.com",
            password="SecurePassword123!",
            first_name="Admin",
            last_name="User",
        )
        self.client.force_authenticate(admin)
        response = self.client.get(url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["users"]["total"], 3)
        self.assertEqual(response.data["organizations"], 2)
        self.assertEqual(len(response.data["users"]["monthly"]), 6)
        self.assertFalse(response.data["payments"]["available"])
        self.assertFalse(response.data["subscriptions"]["available"])

    def test_customer_cannot_grant_themselves_staff_access(self):
        token = Token.objects.create(user=self.member)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")

        response = self.client.patch(
            reverse("accounts:me"),
            {"is_staff": True},
            format="json",
        )

        self.member.refresh_from_db()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data["is_staff"])
        self.assertFalse(self.member.is_staff)
