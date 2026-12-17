import json
from pathlib import Path
from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import connection

from assessments.models import Assignment, AssignmentSubmission, Question, QuestionOption, Quiz, QuizAttempt
from commerce.models import Certificate, Coupon, Order, OrderItem, Payment, RefundRequest
from core.models import AuditLog, FAQ, MediaAsset, NewsletterSubscriber, Notification, PlatformSettings, SupportMessage, SupportTicket
from courses.models import (
    CareerPath,
    Category,
    Course,
    CourseAnnouncement,
    CourseNote,
    CourseResource,
    CourseReview,
    CourseSection,
    Enrollment,
    LearningActivity,
    Lesson,
    LessonBookmark,
    LessonProgress,
    WishlistItem,
)
from users.models import User


MODEL_MAP = {
    "users.User": User,
    "core.PlatformSettings": PlatformSettings,
    "core.FAQ": FAQ,
    "core.NewsletterSubscriber": NewsletterSubscriber,
    "core.MediaAsset": MediaAsset,
    "core.Notification": Notification,
    "core.SupportTicket": SupportTicket,
    "core.SupportMessage": SupportMessage,
    "core.AuditLog": AuditLog,
    "courses.Category": Category,
    "courses.Course": Course,
    "courses.CourseSection": CourseSection,
    "courses.Lesson": Lesson,
    "courses.CourseResource": CourseResource,
    "courses.Enrollment": Enrollment,
    "courses.LessonProgress": LessonProgress,
    "courses.WishlistItem": WishlistItem,
    "courses.CourseReview": CourseReview,
    "courses.CourseNote": CourseNote,
    "courses.LessonBookmark": LessonBookmark,
    "courses.LearningActivity": LearningActivity,
    "courses.CourseAnnouncement": CourseAnnouncement,
    "courses.CareerPath": CareerPath,
    "assessments.Quiz": Quiz,
    "assessments.Question": Question,
    "assessments.QuestionOption": QuestionOption,
    "assessments.QuizAttempt": QuizAttempt,
    "assessments.Assignment": Assignment,
    "assessments.AssignmentSubmission": AssignmentSubmission,
    "commerce.Coupon": Coupon,
    "commerce.Order": Order,
    "commerce.OrderItem": OrderItem,
    "commerce.Payment": Payment,
    "commerce.RefundRequest": RefundRequest,
    "commerce.Certificate": Certificate,
}


class Command(BaseCommand):
    help = "Exports all LMS tables and a record-count manifest JSON for safe PostgreSQL migration."

    def add_arguments(self, parser):
        parser.add_argument(
            "--output",
            default=str(Path(settings.BASE_DIR) / "backups" / "lms_snapshot.json"),
            help="Path for the exported Django JSON fixture.",
        )

    def handle(self, *args, **options):
        out_path = Path(options["output"])
        out_path.parent.mkdir(parents=True, exist_ok=True)
        manifest_path = out_path.with_suffix(".manifest.json")

        counts = {label: model.objects.count() for label, model in MODEL_MAP.items()}
        manifest = {
            "source_vendor": connection.vendor,
            "counts": counts,
        }

        self.stdout.write(f"Exporting {connection.vendor} snapshot to {out_path} ...")
        with open(out_path, "w", encoding="utf-8") as fh:
            call_command(
                "dumpdata",
                "users",
                "core",
                "courses",
                "assessments",
                "commerce",
                natural_foreign=True,
                natural_primary=False,
                indent=2,
                stdout=fh,
            )

        manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        # Validate JSON structure immediately
        loaded = json.loads(out_path.read_text(encoding="utf-8"))
        self.stdout.write(
            self.style.SUCCESS(
                f"Snapshot exported cleanly: {len(loaded)} serialized objects -> {out_path} (manifest: {manifest_path})"
            )
        )
