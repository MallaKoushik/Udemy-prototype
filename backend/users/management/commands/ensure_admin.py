import os
from django.core.management.base import BaseCommand
from users.models import User


class Command(BaseCommand):
    help = (
        "Safely bootstraps a production Super Admin from DJANGO_SUPERUSER_EMAIL "
        "and DJANGO_SUPERUSER_PASSWORD env vars without overwriting existing accounts."
    )

    def handle(self, *args, **options):
        email = (os.environ.get("DJANGO_SUPERUSER_EMAIL") or "").strip().lower()
        password = os.environ.get("DJANGO_SUPERUSER_PASSWORD") or ""
        full_name = (os.environ.get("DJANGO_SUPERUSER_NAME") or "Studio Admin").strip()

        if not email or not password:
            self.stdout.write("DJANGO_SUPERUSER_EMAIL/PASSWORD not set; skipping ensure_admin.")
            return

        existing = User.objects.filter(email__iexact=email).first()
        if existing:
            self.stdout.write(f"Admin bootstrap skipped: account '{email}' already exists (non-destructive).")
            return

        parts = full_name.split(None, 1)
        first_name = parts[0] if parts else "Studio"
        last_name = parts[1] if len(parts) > 1 else "Admin"
        base_username = email.split("@")[0][:24] or "superadmin"
        username = base_username
        idx = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username[:20]}{idx}"
            idx += 1

        user = User(
            username=username,
            email=email,
            first_name=first_name,
            last_name=last_name,
            role=User.ROLE_SUPER_ADMIN,
            is_staff=True,
            is_superuser=True,
            is_email_verified=True,
        )
        user.set_password(password)
        user.save()
        self.stdout.write(self.style.SUCCESS(f"Created initial production Super Admin: {email}"))
