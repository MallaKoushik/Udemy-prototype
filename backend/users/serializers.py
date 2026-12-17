from rest_framework import serializers
from services.storage import get_storage_service
from users.models import User


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.ReadOnlyField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "avatar_url",
            "headline",
            "bio",
            "phone",
            "organization",
            "job_title",
            "location",
            "is_active",
            "is_email_verified",
            "notification_preferences",
            "last_active_at",
            "created_at",
        ]
        read_only_fields = ["id", "role", "is_email_verified", "created_at"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if data.get("avatar_url"):
            data["avatar_url"] = get_storage_service().resolve_access_url(data["avatar_url"])
        return data


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    full_name = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ["email", "username", "password", "first_name", "last_name", "full_name", "organization", "job_title"]
        extra_kwargs = {
            "username": {"required": False},
            "first_name": {"required": False},
            "last_name": {"required": False},
        }

    def create(self, validated_data):
        full_name = validated_data.pop("full_name", "").strip()
        first_name = validated_data.get("first_name", "")
        last_name = validated_data.get("last_name", "")
        if full_name and not first_name:
            parts = full_name.split(" ", 1)
            first_name = parts[0]
            last_name = parts[1] if len(parts) > 1 else ""

        email = validated_data["email"].lower().strip()
        username = validated_data.get("username") or email.split("@")[0]
        base_username = username
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}{counter}"
            counter += 1

        user = User.objects.create_user(
            username=username,
            email=email,
            password=validated_data["password"],
            first_name=first_name,
            last_name=last_name,
            organization=validated_data.get("organization", ""),
            job_title=validated_data.get("job_title", ""),
            role=User.ROLE_LEARNER,
            is_email_verified=False,
        )
        return user
