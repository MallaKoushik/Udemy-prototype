from django.urls import include, path
from rest_framework.routers import DefaultRouter
from core.views import (
    AdminFAQViewSet,
    AdminSettingsView,
    AuditLogViewSet,
    MediaAssetViewSet,
    NewsletterSubscribeView,
    NotificationViewSet,
    PublicSettingsView,
    RefreshSignedMediaUrlView,
    SupportTicketViewSet,
)

router = DefaultRouter()
router.register("admin/faqs", AdminFAQViewSet, basename="admin-faqs")
router.register("admin/media", MediaAssetViewSet, basename="admin-media")
router.register("admin/audit-logs", AuditLogViewSet, basename="admin-audit-logs")
router.register("notifications", NotificationViewSet, basename="notifications")
router.register("support/tickets", SupportTicketViewSet, basename="support-tickets")

urlpatterns = [
    path("public/settings/", PublicSettingsView.as_view(), name="public-settings"),
    path("public/newsletter/", NewsletterSubscribeView.as_view(), name="public-newsletter"),
    path("admin/settings/", AdminSettingsView.as_view(), name="admin-settings"),
    path("media/refresh-url/", RefreshSignedMediaUrlView.as_view(), name="refresh-media-url"),
    path("", include(router.urls)),
]
