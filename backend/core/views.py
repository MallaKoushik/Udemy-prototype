import mimetypes
import os
import re
import uuid
from pathlib import Path
from django.conf import settings
from django.db import connection
from django.http import FileResponse, Http404, HttpResponse, StreamingHttpResponse
from rest_framework import status, views, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response


class HealthCheckView(views.APIView):
    """Render health check endpoint verifying web process and database connectivity."""

    permission_classes = [AllowAny]

    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
            db_ok = True
        except Exception:
            db_ok = False

        payload = {
            "status": "ok" if db_ok else "degraded",
            "database": connection.vendor if db_ok else "unreachable",
            "storage": getattr(settings, "STORAGE_PROVIDER", "local"),
            "payment_gateway": getattr(settings, "PAYMENT_GATEWAY_PROVIDER", "simulated"),
            "demo_mode": settings.DEMO_MODE,
        }
        return Response(payload, status=status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE)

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
from core.permissions import IsSuperAdmin
from core.serializers import (
    AuditLogSerializer,
    FAQSerializer,
    MediaAssetSerializer,
    NewsletterSubscriberSerializer,
    NotificationSerializer,
    PlatformSettingsSerializer,
    SupportMessageSerializer,
    SupportTicketSerializer,
)
from core.utils import create_notification, record_audit_log
from services.storage import get_storage_service
from users.models import User


class PublicSettingsView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        settings_obj = PlatformSettings.get_solo()
        faqs = FAQ.objects.filter(is_active=True)
        return Response({
            "settings": PlatformSettingsSerializer(settings_obj).data,
            "faqs": FAQSerializer(faqs, many=True).data,
            "demo_mode": settings.DEMO_MODE,
        })


class AdminSettingsView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        return Response(PlatformSettingsSerializer(PlatformSettings.get_solo()).data)

    def patch(self, request):
        settings_obj = PlatformSettings.get_solo()
        serializer = PlatformSettingsSerializer(settings_obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        record_audit_log(
            request.user,
            "PLATFORM_SETTINGS_UPDATED",
            "PlatformSettings",
            settings_obj.id,
            settings_obj.company_name,
            {"updated_fields": list(request.data.keys())},
            request=request,
        )
        return Response(serializer.data)


class AdminFAQViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = FAQSerializer
    queryset = FAQ.objects.all()
    pagination_class = None

    def perform_create(self, serializer):
        faq = serializer.save()
        record_audit_log(self.request.user, "FAQ_CREATED", "FAQ", faq.id, faq.question, request=self.request)

    def perform_update(self, serializer):
        faq = serializer.save()
        record_audit_log(self.request.user, "FAQ_UPDATED", "FAQ", faq.id, faq.question, request=self.request)

    def perform_destroy(self, instance):
        record_audit_log(self.request.user, "FAQ_DELETED", "FAQ", instance.id, instance.question, request=self.request)
        instance.delete()


class NewsletterSubscribeView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        if not email or "@" not in email:
            return Response({"detail": "Please provide a valid email address."}, status=status.HTTP_400_BAD_REQUEST)
        sub, created = NewsletterSubscriber.objects.get_or_create(email=email)
        return Response(
            {
                "detail": "Subscribed to learning updates!" if created else "You are already subscribed.",
                "subscriber": NewsletterSubscriberSerializer(sub).data,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class NotificationViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = NotificationSerializer
    pagination_class = None

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    @action(detail=False, methods=["post"])
    def mark_all_read(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({"detail": "All notifications marked as read."})

    @action(detail=True, methods=["post"])
    def mark_read(self, request, pk=None):
        notif = self.get_object()
        notif.is_read = True
        notif.save(update_fields=["is_read"])
        return Response(NotificationSerializer(notif).data)


class SupportTicketViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = SupportTicketSerializer
    filterset_fields = ["status", "priority", "category"]
    search_fields = ["ticket_number", "subject", "user__email", "user__first_name", "user__last_name"]

    def get_queryset(self):
        qs = SupportTicket.objects.select_related("user").prefetch_related("messages", "messages__sender")
        if self.request.user.role == User.ROLE_SUPER_ADMIN:
            return qs
        return qs.filter(user=self.request.user)

    def create(self, request, *args, **kwargs):
        subject = (request.data.get("subject") or "").strip()
        message_text = (request.data.get("message") or "").strip()
        if not subject or not message_text:
            return Response({"detail": "Subject and initial message are required."}, status=status.HTTP_400_BAD_REQUEST)

        ticket_no = f"TKT-{uuid.uuid4().hex[:6].upper()}"
        ticket = SupportTicket.objects.create(
            ticket_number=ticket_no,
            user=request.user,
            subject=subject,
            category=request.data.get("category", "General"),
            priority=request.data.get("priority", "medium"),
            status="open",
        )
        SupportMessage.objects.create(
            ticket=ticket,
            sender=request.user,
            message=message_text,
            is_admin_reply=(request.user.role == User.ROLE_SUPER_ADMIN),
        )

        # Notify admins
        for admin_user in User.objects.filter(role=User.ROLE_SUPER_ADMIN, is_active=True):
            create_notification(
                admin_user,
                f"New Support Ticket {ticket_no}",
                f"{request.user.full_name} opened ticket: {subject}",
                category="support",
                link="/admin/support",
            )
        return Response(SupportTicketSerializer(ticket).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def reply(self, request, pk=None):
        ticket = self.get_object()
        msg_text = (request.data.get("message") or "").strip()
        if not msg_text:
            return Response({"detail": "Reply message cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)

        is_admin = request.user.role == User.ROLE_SUPER_ADMIN
        msg = SupportMessage.objects.create(
            ticket=ticket,
            sender=request.user,
            message=msg_text,
            is_admin_reply=is_admin,
        )
        if is_admin and ticket.status == "open":
            ticket.status = "in_progress"
            ticket.save(update_fields=["status", "updated_at"])
        else:
            ticket.save(update_fields=["updated_at"])

        if is_admin and ticket.user_id != request.user.id:
            create_notification(
                ticket.user,
                f"Support Reply on {ticket.ticket_number}",
                f"Admin replied to '{ticket.subject}': {msg_text[:100]}",
                category="support",
                link="/learner/support",
            )
            record_audit_log(
                request.user,
                "SUPPORT_TICKET_REPLIED",
                "SupportTicket",
                ticket.id,
                ticket.ticket_number,
                request=request,
            )
        return Response(SupportMessageSerializer(msg).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["patch"])
    def update_status(self, request, pk=None):
        ticket = self.get_object()
        if request.user.role != User.ROLE_SUPER_ADMIN and request.data.get("status") not in ("closed",):
            return Response({"detail": "Only Super Admin can change ticket status."}, status=status.HTTP_403_FORBIDDEN)

        new_status = request.data.get("status")
        new_priority = request.data.get("priority")
        if new_status in ("open", "in_progress", "resolved", "closed"):
            ticket.status = new_status
        if new_priority in ("low", "medium", "high", "urgent") and request.user.role == User.ROLE_SUPER_ADMIN:
            ticket.priority = new_priority
        ticket.save()

        if request.user.role == User.ROLE_SUPER_ADMIN:
            create_notification(
                ticket.user,
                f"Ticket {ticket.ticket_number} Updated",
                f"Status for '{ticket.subject}' changed to {ticket.status.replace('_', ' ').title()}.",
                category="support",
                link="/learner/support",
            )
            record_audit_log(
                request.user,
                "SUPPORT_TICKET_STATUS_UPDATED",
                "SupportTicket",
                ticket.id,
                f"{ticket.ticket_number} -> {ticket.status}",
                request=request,
            )
        return Response(SupportTicketSerializer(ticket).data)


class MediaAssetViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = MediaAssetSerializer
    queryset = MediaAsset.objects.select_related("uploaded_by").all()
    filterset_fields = ["file_type"]
    search_fields = ["title", "file_url"]

    def create(self, request, *args, **kwargs):
        file_obj = request.FILES.get("file")
        if not file_obj:
            return Response({"detail": "A file is required."}, status=status.HTTP_400_BAD_REQUEST)

        file_type = request.data.get("file_type")
        mime_type = getattr(file_obj, "content_type", "") or mimetypes.guess_type(file_obj.name)[0] or ""
        if not file_type:
            if mime_type.startswith("video/"):
                file_type = MediaAsset.TYPE_VIDEO
            elif mime_type.startswith("image/"):
                file_type = MediaAsset.TYPE_IMAGE
            elif mime_type == "application/pdf" or file_obj.name.lower().endswith(".pdf"):
                file_type = MediaAsset.TYPE_PDF
            else:
                file_type = MediaAsset.TYPE_DOCUMENT

        folder_map = {
            MediaAsset.TYPE_VIDEO: "videos",
            MediaAsset.TYPE_IMAGE: "thumbnails",
            MediaAsset.TYPE_PDF: "resources",
            MediaAsset.TYPE_DOCUMENT: "uploads",
        }
        saved = get_storage_service().save_file(file_obj, folder=folder_map.get(file_type, "uploads"))

        asset = MediaAsset.objects.create(
            title=request.data.get("title") or file_obj.name,
            file_url=saved["file_url"],
            file_type=file_type,
            mime_type=mime_type,
            file_size=saved["file_size"],
            duration_seconds=int(request.data.get("duration_seconds") or 0),
            uploaded_by=request.user,
        )
        record_audit_log(request.user, "MEDIA_UPLOADED", "MediaAsset", asset.id, asset.title, request=request)
        return Response(MediaAssetSerializer(asset).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def replace(self, request, pk=None):
        asset = self.get_object()
        file_obj = request.FILES.get("file")
        if not file_obj:
            return Response({"detail": "Replacement file is required."}, status=status.HTTP_400_BAD_REQUEST)
        storage = get_storage_service()
        storage.delete_file(asset.file_url)
        saved = storage.save_file(file_obj, folder="uploads")
        asset.file_url = saved["file_url"]
        asset.file_size = saved["file_size"]
        asset.mime_type = getattr(file_obj, "content_type", "") or asset.mime_type
        asset.save()
        record_audit_log(request.user, "MEDIA_REPLACED", "MediaAsset", asset.id, asset.title, request=request)
        return Response(MediaAssetSerializer(asset).data)

    def perform_destroy(self, instance):
        get_storage_service().delete_file(instance.file_url)
        record_audit_log(self.request.user, "MEDIA_DELETED", "MediaAsset", instance.id, instance.title, request=self.request)
        instance.delete()


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = AuditLogSerializer
    queryset = AuditLog.objects.select_related("user").all()
    filterset_fields = ["action", "entity_type"]
    search_fields = ["action", "entity_type", "entity_label", "user__email"]


def serve_media_range(request, path):
    """Serve local media files with HTTP Range support so HTML5 <video> seeking works reliably."""
    media_root = Path(settings.MEDIA_ROOT).resolve()
    full_path = (media_root / path).resolve()
    if not str(full_path).startswith(str(media_root)) or not full_path.exists() or not full_path.is_file():
        raise Http404("Media file not found")

    content_type, _ = mimetypes.guess_type(str(full_path))
    if not content_type:
        if str(full_path).endswith(".webm"):
            content_type = "video/webm"
        elif str(full_path).endswith(".mp4"):
            content_type = "video/mp4"
        else:
            content_type = "application/octet-stream"

    file_size = full_path.stat().st_size
    range_header = request.META.get("HTTP_RANGE", "").strip()
    range_match = re.match(r"bytes=(\d+)-(\d*)", range_header)

    if range_match:
        start = int(range_match.group(1))
        end = int(range_match.group(2)) if range_match.group(2) else file_size - 1
        end = min(end, file_size - 1)
        if start > end or start >= file_size:
            return HttpResponse(status=416)
        length = end - start + 1

        def file_iterator(filepath, offset, remaining, chunk_size=65536):
            with open(filepath, "rb") as f:
                f.seek(offset)
                while remaining > 0:
                    data = f.read(min(chunk_size, remaining))
                    if not data:
                        break
                    remaining -= len(data)
                    yield data

        resp = StreamingHttpResponse(file_iterator(full_path, start, length), status=206, content_type=content_type)
        resp["Content-Length"] = str(length)
        resp["Content-Range"] = f"bytes {start}-{end}/{file_size}"
        resp["Accept-Ranges"] = "bytes"
        return resp

    resp = FileResponse(open(full_path, "rb"), content_type=content_type)
    resp["Content-Length"] = str(file_size)
    resp["Accept-Ranges"] = "bytes"
    return resp
