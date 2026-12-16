from django.contrib.auth.models import AbstractUser
from django.db import models


def default_notification_prefs():
    return {
        "course_updates": True,
        "promotions": True,
        "support_replies": True,
        "certificate_alerts": True,
    }


class User(AbstractUser):
    ROLE_SUPER_ADMIN = "SUPER_ADMIN"
    ROLE_LEARNER = "LEARNER"
    ROLE_CHOICES = (
        (ROLE_SUPER_ADMIN, "Super Admin"),
        (ROLE_LEARNER, "Learner"),
    )

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default=ROLE_LEARNER)
    avatar_url = models.CharField(max_length=500, blank=True, default="")
    headline = models.CharField(max_length=200, blank=True, default="")
    bio = models.TextField(blank=True, default="")
    phone = models.CharField(max_length=40, blank=True, default="")
    organization = models.CharField(max_length=150, blank=True, default="")
    job_title = models.CharField(max_length=120, blank=True, default="")
    location = models.CharField(max_length=120, blank=True, default="")
    is_email_verified = models.BooleanField(default=True)
    email_verification_token = models.CharField(max_length=128, blank=True, default="")
    password_reset_token = models.CharField(max_length=128, blank=True, default="")
    password_reset_expires = models.DateTimeField(null=True, blank=True)
    notification_preferences = models.JSONField(default=default_notification_prefs)
    last_active_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.get_full_name() or self.username} ({self.email})"

    @property
    def full_name(self):
        name = f"{self.first_name} {self.last_name}".strip()
        return name or self.username
