import os
from getpass import getpass

from django.conf import settings
from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError

from accounts.models import User


class Command(BaseCommand):
    help = "Create the initial ProfessionalMail administrator account."

    def add_arguments(self, parser):
        parser.add_argument("--email", default="admin@gmail.com")

    def handle(self, *args, **options):
        email = options["email"].strip().lower()
        existing_user = User.objects.filter(email=email).first()
        if existing_user:
            if existing_user.is_superuser:
                self.stdout.write(self.style.WARNING("This superuser already exists."))
                return
            raise CommandError(
                "An account with this email already exists and is not a superuser."
            )

        password = os.environ.get("ADMIN_PASSWORD")
        if not password:
            if not self.stdin.isatty():
                raise CommandError(
                    "Set ADMIN_PASSWORD or run this command interactively."
                )
            password = getpass("Admin password: ")
            confirmation = getpass("Confirm admin password: ")
            if password != confirmation:
                raise CommandError("The passwords do not match.")

        if password == "admin":
            if not settings.DEBUG:
                raise CommandError(
                    "The password 'admin' is only permitted when DEBUG=True."
                )
            self.stderr.write(
                self.style.WARNING(
                    "Using the development-only password 'admin'. Do not deploy it."
                )
            )
        else:
            try:
                password_validation.validate_password(
                    password,
                    user=User(email=email, first_name="Admin", last_name=""),
                )
            except ValidationError as error:
                raise CommandError(str(error)) from error

        User.objects.create_superuser(
            email=email,
            password=password,
            first_name="Admin",
            last_name="",
        )
        self.stdout.write(self.style.SUCCESS(f"Administrator created: {email}"))
