from django.contrib import admin
from django.urls import include, path, re_path
from core.views import HealthCheckView, serve_media_range

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/health/", HealthCheckView.as_view(), name="health-check"),
    path("api/", include("users.urls")),
    path("api/", include("core.urls")),
    path("api/", include("courses.urls")),
    path("api/", include("assessments.urls")),
    path("api/", include("commerce.urls")),
    re_path(r"^media/(?P<path>.*)$", serve_media_range),
]
