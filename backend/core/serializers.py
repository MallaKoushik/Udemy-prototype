from rest_framework import serializers
from services.storage import get_storage_service
from core.models import (
    AuditLog,
    FAQ,
    MediaAsset,
    NewsletterSubscriber,
    Notification,
    PlatformSettings,
    SupportMessage,
    SupportTicket,
)


class FAQSerializer(serializers.ModelSerializer):
    class Meta:
        model = FAQ
        fields = ["id", "question", "answer", "order", "is_active"]


class PlatformSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformSettings
        fields = "__all__"


class NewsletterSubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ["id", "email", "subscribed_at"]


class MediaAssetSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.CharField(source="uploaded_by.full_name", read_only=True, default="System")
    access_url = serializers.SerializerMethodField()

    class Meta:
        model = MediaAsset
        fields = [
            "id",
            "title",
            "file_url",
            "access_url",
            "file_type",
            "mime_type",
            "file_size",
            "duration_seconds",
            "uploaded_by",
            "uploaded_by_name",
            "created_at",
        ]
        read_only_fields = ["id", "uploaded_by", "created_at"]

    def get_access_url(self, obj):
        return get_storage_service().resolve_access_url(obj.file_url)


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "title", "message", "category", "link", "is_read", "created_at"]


class SupportMessageSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source="sender.full_name", read_only=True, default="System")
    sender_role = serializers.CharField(source="sender.role", read_only=True, default="LEARNER")

    class Meta:
        model = SupportMessage
        fields = ["id", "ticket", "sender", "sender_name", "sender_role", "message", "is_admin_reply", "created_at"]
        read_only_fields = ["id", "ticket", "sender", "is_admin_reply", "created_at"]


class SupportTicketSerializer(serializers.ModelSerializer):
    messages = SupportMessageSerializer(many=True, read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_email = serializers.CharField(source="user.email", read_only=True)

    class Meta:
        model = SupportTicket
        fields = [
            "id",
            "ticket_number",
            "user",
            "user_name",
            "user_email",
            "subject",
            "category",
            "priority",
            "status",
            "messages",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "ticket_number", "user", "created_at", "updated_at"]


class AuditLogSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source="user.email", read_only=True, default="System")
    user_name = serializers.CharField(source="user.full_name", read_only=True, default="System")

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "user",
            "user_email",
            "user_name",
            "action",
            "entity_type",
            "entity_id",
            "entity_label",
            "details",
            "ip_address",
            "created_at",
        ]
