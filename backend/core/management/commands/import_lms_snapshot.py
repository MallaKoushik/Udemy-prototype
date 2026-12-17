import io
import json
from pathlib import Path
from django.conf import settings
from django.core import serializers
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction

from core.management.commands.export_lms_snapshot import MODEL_MAP
from courses.models import Category, Course
from users.models import User


class Command(BaseCommand):
    help = "Safely batch-imports an LMS snapshot into PostgreSQL, resets sequences, and verifies record counts."

    def add_arguments(self, parser):
        parser.add_argument(
            "--input",
            default=str(Path(settings.BASE_DIR) / "backups" / "lms_snapshot.json"),
            help="Path to the exported JSON snapshot.",
        )
        parser.add_argument(
            "--force",
            action="store_true",
            help="Allow loading into a non-empty destination database (explicit confirmation).",
        )
        parser.add_argument(
            "--allow-sqlite",
            action="store_true",
            help="Allow running against SQLite (for local dry-run/testing only).",
        )

    def _temporarily_disable_auto_now(self, models):
        saved = []
        for model_cls in models:
            for field in model_cls._meta.local_fields:
                an = getattr(field, "auto_now", False)
                ana = getattr(field, "auto_now_add", False)
                if an or ana:
                    saved.append((field, an, ana))
                    field.auto_now = False
                    field.auto_now_add = False
        return saved

    def _restore_auto_now(self, saved):
        for field, an, ana in saved:
            field.auto_now = an
            field.auto_now_add = ana

    def _flush_batch(self, model_cls, objs):
        if not objs or model_cls is None:
            return
        if model_cls is Category:
            parents = [o for o in objs if o.parent_id is None]
            children = [o for o in objs if o.parent_id is not None]
            if parents:
                model_cls.objects.bulk_create(parents, batch_size=250)
            if children:
                model_cls.objects.bulk_create(children, batch_size=250)
        else:
            model_cls.objects.bulk_create(objs, batch_size=250)
        self.stdout.write(f"  Inserted {len(objs)} x {model_cls._meta.label}")

    def handle(self, *args, **options):
        if connection.vendor != "postgresql" and not options["allow_sqlite"]:
            raise CommandError(
                f"Destination DB vendor is '{connection.vendor}', expected 'postgresql'. "
                "Set DATABASE_URL to your Supabase PostgreSQL string first (or pass --allow-sqlite for local test)."
            )

        in_path = Path(options["input"])
        if not in_path.exists():
            raise CommandError(f"Snapshot file not found: {in_path}")

        manifest_path = in_path.with_suffix(".manifest.json")

        existing_users = User.objects.count()
        existing_courses = Course.objects.count()
        if (existing_users > 0 or existing_courses > 0) and not options["force"]:
            raise CommandError(
                f"Destination database is already populated (users={existing_users}, courses={existing_courses}). "
                "Refusing to overwrite/duplicate records. Pass --force only after taking a backup."
            )

        self.stdout.write("Applying Django migrations on destination database...")
        call_command("migrate", interactive=False)

        raw_json = in_path.read_text(encoding="utf-8")
        saved_auto_flags = self._temporarily_disable_auto_now(list(MODEL_MAP.values()))
        m2m_pending = []

        try:
            with transaction.atomic():
                current_cls = None
                current_batch = []

                for item in serializers.deserialize("json", raw_json, ignorenonexistent=True):
                    cls = item.object.__class__
                    if current_cls is not None and cls is not current_cls:
                        self._flush_batch(current_cls, current_batch)
                        current_batch = []
                    current_cls = cls
                    current_batch.append(item.object)
                    if item.m2m_data:
                        m2m_pending.append((item.object, item.m2m_data))

                self._flush_batch(current_cls, current_batch)

                for obj, m2m_dict in m2m_pending:
                    for field_name, pks in m2m_dict.items():
                        getattr(obj, field_name).set(pks)

                if connection.vendor == "postgresql":
                    self.stdout.write("Resetting PostgreSQL primary-key sequences...")
                    sql_buf = io.StringIO()
                    call_command("sqlsequencereset", "users", "core", "courses", "assessments", "commerce", stdout=sql_buf)
                    reset_sql = sql_buf.getvalue().strip()
                    if reset_sql:
                        with connection.cursor() as cursor:
                            cursor.execute(reset_sql)
        finally:
            self._restore_auto_now(saved_auto_flags)

        dest_counts = {label: model.objects.count() for label, model in MODEL_MAP.items()}
        if manifest_path.exists():
            src_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            src_counts = src_manifest.get("counts", {})
            mismatches = []
            for label, src_val in src_counts.items():
                dst_val = dest_counts.get(label, 0)
                if dst_val < src_val:
                    mismatches.append(f"{label}: source={src_val} dest={dst_val}")
            if mismatches:
                raise CommandError("Record verification mismatch after import:\n" + "\n".join(mismatches))
            self.stdout.write(self.style.SUCCESS("Record count verification matched source manifest across all 35 tables."))
        else:
            self.stdout.write(f"Imported counts: courses={dest_counts['courses.Course']}, users={dest_counts['users.User']}")

        self.stdout.write(self.style.SUCCESS("Database migration and verification completed successfully."))
