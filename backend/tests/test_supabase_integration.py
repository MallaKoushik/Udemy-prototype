import json
from unittest.mock import MagicMock, patch

import dj_database_url
import pytest
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APIClient

from core.models import MediaAsset
from courses.models import Category, Course, CourseSection, Enrollment, Lesson
from services.storage import StorageBackendError, StorageValidationError, SupabaseStorageService
from users.models import User


@pytest.mark.django_db
def test_supabase_database_url_pooler_parsing_and_special_chars():
    # Passwords containing URL-encoded special characters (# -> %23, @ -> %40)
    url = "postgresql://postgres.projref:Strong%23Pass%4099@aws-0-us-east-1.pooler.supabase.com:5432/postgres"
    parsed = dj_database_url.parse(url, conn_max_age=60, conn_health_checks=True, ssl_require=True)
    assert parsed["ENGINE"] == "django.db.backends.postgresql"
    assert parsed["PASSWORD"] == "Strong#Pass@99"
    assert parsed["HOST"] == "aws-0-us-east-1.pooler.supabase.com"
    assert parsed["PORT"] == 5432
    assert parsed["OPTIONS"]["sslmode"] == "require"


def test_production_mode_rejects_missing_database_url(monkeypatch):
    import subprocess
    import sys

    env = {"PATH": "", "DJANGO_DEBUG": "False", "DJANGO_SECRET_KEY": "prod-test-secret-key-for-ci-validation-only", "DATABASE_URL": ""}
    proc = subprocess.run(
        [sys.executable, "-c", "import lms_backend.settings"],
        cwd=r"d:\LMS PROTOTYPE\backend",
        env=env,
        capture_output=True,
        text=True,
    )
    assert proc.returncode != 0
    assert "DATABASE_URL must be configured when DJANGO_DEBUG is False" in proc.stderr


def test_supabase_storage_validation_and_urls():
    svc = SupabaseStorageService()

    # Invalid extension blocked
    with pytest.raises(StorageValidationError):
        svc.create_signed_upload_url("malware.exe", folder="videos", content_type="application/octet-stream", file_size=1024)

    # Oversized upload blocked (default 50 MB)
    with override_settings(SUPABASE_MAX_UPLOAD_MB=50):
        with pytest.raises(StorageValidationError):
            svc.create_signed_upload_url("huge.mp4", folder="videos", content_type="video/mp4", file_size=60 * 1024 * 1024)

    # Missing credentials rejected cleanly
    with override_settings(SUPABASE_URL="", SUPABASE_SERVICE_ROLE_KEY=""):
        with pytest.raises(StorageBackendError):
            svc.create_signed_upload_url("lesson.mp4", folder="videos", content_type="video/mp4", file_size=1024)


@override_settings(
    STORAGE_PROVIDER="supabase",
    SUPABASE_URL="https://demo-proj.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY="test-service-role-key-not-real",
    SUPABASE_SIGNED_URL_EXPIRY=1800,
)
def test_supabase_storage_signed_upload_download_and_delete():
    svc = SupabaseStorageService()

    mock_upload_sign = MagicMock(status=200, data=json.dumps({"url": "/object/upload/sign/course-videos/videos/abc.mp4?token=up123", "token": "up123"}).encode())
    mock_download_sign = MagicMock(status=200, data=json.dumps({"signedURL": "/object/sign/course-videos/videos/abc.mp4?token=dl456"}).encode())
    mock_delete = MagicMock(status=200, data=b"{}")

    with patch.object(svc._http, "request", side_effect=[mock_upload_sign, mock_download_sign, mock_delete]) as req_mock:
        init_res = svc.create_signed_upload_url("intro.mp4", folder="videos", content_type="video/mp4", file_size=1024)
        assert init_res["is_direct"] is True
        assert init_res["file_url"].startswith("supabase://course-videos/videos/")
        assert init_res["upload_url"].startswith("https://demo-proj.supabase.co/storage/v1/object/upload/sign/course-videos/")

        signed_url = svc.resolve_access_url(init_res["file_url"])
        assert "token=dl456" in signed_url
        assert signed_url.startswith("https://demo-proj.supabase.co/storage/v1/object/sign/")

        deleted = svc.delete_file(init_res["file_url"])
        assert deleted is True
        assert req_mock.call_count == 3


@pytest.mark.django_db
@override_settings(
    STORAGE_PROVIDER="supabase",
    SUPABASE_URL="https://demo-proj.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY="test-service-role-key-not-real",
)
def test_authorized_refresh_signed_media_url_and_health_check():
    admin = User.objects.create_user(username="adm_sup", email="adm_sup@test.demo", password="Password123!", role="SUPER_ADMIN")
    enrolled_learner = User.objects.create_user(username="enr_sup", email="enr_sup@test.demo", password="Password123!", role="LEARNER")
    other_learner = User.objects.create_user(username="oth_sup", email="oth_sup@test.demo", password="Password123!", role="LEARNER")

    cat = Category.objects.create(name="Cloud", slug="cloud-sup")
    course = Course.objects.create(
        title="Supabase Cloud Course",
        slug="supabase-cloud-course",
        category=cat,
        status="published",
        preview_video_url="https://demo-proj.supabase.co/storage/v1/object/public/course-previews/previews/p.webm",
    )
    sec = CourseSection.objects.create(course=course, title="Section 1", order=1)
    free_lesson = Lesson.objects.create(section=sec, title="Free Intro", lesson_type="video", video_url="supabase://course-videos/videos/free.webm", is_free_preview=True, order=1)
    paid_lesson = Lesson.objects.create(section=sec, title="Paid Deep Dive", lesson_type="video", video_url="supabase://course-videos/videos/paid.webm", is_free_preview=False, order=2)
    Enrollment.objects.create(user=enrolled_learner, course=course, status="active")

    anon = APIClient()
    # Public detail hides paid lesson video_url even when supabase:// is configured
    with patch.object(SupabaseStorageService, "resolve_access_url", side_effect=lambda u, expires_in=None: f"https://signed/{u}"):
        detail = anon.get(f"/api/courses/{course.slug}/").json()
        lessons = detail["sections"][0]["lessons"]
        assert lessons[0]["video_url"].startswith("https://signed/")
        assert lessons[1]["video_url"] == ""

        # Refresh endpoint allows free preview anonymously, blocks paid lesson
        r_free = anon.post("/api/media/refresh-url/", {"lesson_id": free_lesson.id}, format="json")
        assert r_free.status_code == 200
        r_paid_anon = anon.post("/api/media/refresh-url/", {"lesson_id": paid_lesson.id}, format="json")
        assert r_paid_anon.status_code == 403

        # Other non-enrolled learner is blocked (403)
        other_client = APIClient()
        other_client.force_authenticate(user=other_learner)
        assert other_client.post("/api/media/refresh-url/", {"lesson_id": paid_lesson.id}, format="json").status_code == 403

        # Enrolled learner gets fresh signed URL (200)
        enr_client = APIClient()
        enr_client.force_authenticate(user=enrolled_learner)
        r_enr = enr_client.post("/api/media/refresh-url/", {"lesson_id": paid_lesson.id}, format="json")
        assert r_enr.status_code == 200
        assert r_enr.json()["url"] == "https://signed/supabase://course-videos/videos/paid.webm"

        # Admin direct-upload-complete saves canonical URL; learner cannot call it
        admin_client = APIClient()
        admin_client.force_authenticate(user=admin)
        r_complete = admin_client.post(
            "/api/admin/media/direct-upload-complete/",
            {"title": "Video.mp4", "file_url": "supabase://course-videos/videos/abc.mp4", "file_type": "video", "file_size": 1024},
            format="json",
        )
        assert r_complete.status_code == 201
        assert r_complete.json()["access_url"] == "https://signed/supabase://course-videos/videos/abc.mp4"
        assert MediaAsset.objects.filter(file_url="supabase://course-videos/videos/abc.mp4").exists()

    other_client = APIClient()
    other_client.force_authenticate(user=other_learner)
    assert other_client.post("/api/admin/media/direct-upload-init/", {"filename": "a.mp4"}, format="json").status_code == 403

    # Health check verifies storage in prod mode (503 if storage unreachable, 200 if ok)
    with override_settings(DEBUG=False):
        with patch.object(SupabaseStorageService, "check_health", return_value={"status": "error", "provider": "supabase"}):
            h_bad = anon.get("/api/health/")
            assert h_bad.status_code == 503
        with patch.object(SupabaseStorageService, "check_health", return_value={"status": "ok", "provider": "supabase", "buckets": 8}):
            h_ok = anon.get("/api/health/")
            assert h_ok.status_code == 200
            assert h_ok.json()["database"]["status"] == "connected"
            assert h_ok.json()["storage"]["buckets"] == 8


@pytest.mark.django_db
def test_migrate_media_dry_run_is_safe():
    call_command("migrate_media_to_supabase", "--dry-run")
