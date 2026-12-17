from pathlib import Path
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from assessments.models import AssignmentSubmission
from core.models import MediaAsset, PlatformSettings
from courses.models import Course, CourseResource, Lesson
from services.storage import SupabaseStorageService
from users.models import User


FOLDER_RULES = [
    ("thumbnails", "/media/thumbnails/"),
    ("videos", "/media/videos/"),
    ("resources", "/media/resources/"),
    ("avatars", "/media/avatars/"),
    ("uploads", "/media/uploads/"),
]


class Command(BaseCommand):
    help = "Migrates local media files under MEDIA_ROOT to Supabase Storage buckets and updates DB references safely."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Inspect all local files and DB references without uploading or modifying the database.",
        )

    def _folder_for_url(self, rel_url: str) -> str:
        for folder, prefix in FOLDER_RULES:
            if rel_url.startswith(prefix):
                return folder
        return "uploads"

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        storage = SupabaseStorageService()

        if not dry_run:
            if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
                raise CommandError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set before running live media migration.")
            bucket_res = storage.ensure_buckets()
            self.stdout.write(f"Supabase buckets ready (created={bucket_res['created']}, existing={len(bucket_res['existing'])})")

        media_root = Path(settings.MEDIA_ROOT)
        targets = [
            (Course, ["thumbnail_url", "preview_video_url"]),
            (Lesson, ["video_url"]),
            (CourseResource, ["file_url"]),
            (MediaAsset, ["file_url"]),
            (User, ["avatar_url"]),
            (PlatformSettings, ["logo_url"]),
            (AssignmentSubmission, ["attachment_url"]),
        ]

        uploaded_cache: dict[tuple[str, str], str] = {}
        migrated_files = 0
        skipped_refs = 0
        failed_files: list[str] = []
        updated_records = 0

        def process_url(raw_url: str, field_name: str) -> str:
            nonlocal migrated_files, skipped_refs
            if not raw_url:
                return raw_url
            if raw_url.startswith("supabase://") or "/storage/v1/object/" in raw_url or raw_url.startswith("http"):
                skipped_refs += 1
                return raw_url
            if not raw_url.startswith("/media/"):
                skipped_refs += 1
                return raw_url

            folder = self._folder_for_url(raw_url)
            if field_name == "preview_video_url" and folder == "videos":
                folder = "previews"

            cache_key = (folder, raw_url)
            if cache_key in uploaded_cache:
                return uploaded_cache[cache_key]

            rel_path = raw_url.replace("/media/", "", 1).lstrip("/")
            local_file = media_root / rel_path
            if not local_file.exists() or not local_file.is_file():
                failed_files.append(f"Missing local file for {raw_url}")
                return raw_url

            if dry_run:
                bucket_name, is_pub = storage.bucket_for_folder(folder)
                self.stdout.write(f"[DRY-RUN] Would upload {local_file.name} -> bucket '{bucket_name}' (public={is_pub})")
                migrated_files += 1
                fake_dest = f"supabase://{bucket_name}/{folder}/{local_file.name}"
                uploaded_cache[cache_key] = fake_dest
                return fake_dest

            try:
                saved = storage.save_bytes(
                    data=local_file.read_bytes(),
                    filename=local_file.name,
                    folder=folder,
                    object_key_override=f"{folder}/{local_file.name}",
                )
                migrated_files += 1
                uploaded_cache[cache_key] = saved["file_url"]
                return saved["file_url"]
            except Exception as exc:
                failed_files.append(f"{raw_url}: {exc}")
                return raw_url

        with transaction.atomic():
            for model_cls, fields in targets:
                for obj in model_cls.objects.all():
                    changed = []
                    for f in fields:
                        old_val = getattr(obj, f) or ""
                        new_val = process_url(old_val, f)
                        if new_val != old_val:
                            setattr(obj, f, new_val)
                            changed.append(f)
                    if changed and not dry_run:
                        obj.save(update_fields=changed)
                        updated_records += 1

        self.stdout.write("\n--- Media Migration Summary ---")
        self.stdout.write(f"Files {'planned' if dry_run else 'migrated'}: {migrated_files}")
        self.stdout.write(f"References skipped (already cloud/empty): {skipped_refs}")
        self.stdout.write(f"Database rows updated: {updated_records}")
        self.stdout.write(f"Failures: {len(failed_files)}")
        for err in failed_files:
            self.stderr.write(f"  FAILED: {err}")
        self.stdout.write("Note: Local files under backend/media/ were preserved untouched.")
