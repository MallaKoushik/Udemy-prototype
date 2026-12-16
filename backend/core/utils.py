import uuid
from django.utils import timezone


def record_audit_log(user, action: str, entity_type: str, entity_id="", entity_label="", details=None, request=None):
    from core.models import AuditLog

    ip = "127.0.0.1"
    if request is not None:
        xff = request.META.get("HTTP_X_FORWARDED_FOR")
        ip = xff.split(",")[0].strip() if xff else request.META.get("REMOTE_ADDR", "127.0.0.1")

    AuditLog.objects.create(
        user=user if user and getattr(user, "is_authenticated", False) else None,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        entity_label=str(entity_label)[:255],
        details=details or {},
        ip_address=ip,
    )


def create_notification(user, title: str, message: str, category: str = "system", link: str = ""):
    from core.models import Notification

    return Notification.objects.create(
        user=user,
        title=title[:200],
        message=message,
        category=category,
        link=link[:255],
    )


def check_and_issue_certificate(user, course):
    """
    Evaluates if the learner has met course completion criteria and issues a certificate if eligible.
    Returns (certificate, newly_issued: bool).
    """
    from commerce.models import Certificate
    from courses.models import Enrollment, Lesson, LessonProgress
    from assessments.models import Quiz, QuizAttempt

    if not course.certificate_enabled:
        return None, False

    existing = Certificate.objects.filter(user=user, course=course).first()
    if existing:
        return existing, False

    enrollment = Enrollment.objects.filter(user=user, course=course, status__in=["active", "completed"]).first()
    if not enrollment:
        return None, False

    total_lessons = Lesson.objects.filter(section__course=course).count()
    completed_lessons = LessonProgress.objects.filter(enrollment=enrollment, is_completed=True).count()
    progress_pct = round((completed_lessons / total_lessons) * 100, 1) if total_lessons > 0 else 100.0

    if progress_pct < course.min_completion_pct:
        return None, False

    if course.require_quiz_pass:
        quizzes = Quiz.objects.filter(course=course, is_published=True, quiz_type="quiz")
        for quiz in quizzes:
            has_passed = QuizAttempt.objects.filter(quiz=quiz, user=user, passed=True).exists()
            if not has_passed:
                return None, False

    cert_id = f"CERT-VL-{timezone.now().year}-{uuid.uuid4().hex[:8].upper()}"
    cert = Certificate.objects.create(
        certificate_id=cert_id,
        user=user,
        course=course,
        learner_name=user.full_name,
        course_title=course.title,
    )
    enrollment.status = "completed"
    enrollment.progress_pct = 100.0 if progress_pct >= 99.9 else progress_pct
    if not enrollment.completed_at:
        enrollment.completed_at = timezone.now()
    enrollment.save(update_fields=["status", "progress_pct", "completed_at"])

    create_notification(
        user=user,
        title="Certificate Earned!",
        message=f"Congratulations! You earned a certificate for completing '{course.title}'. Certificate ID: {cert_id}",
        category="certificate",
        link="/learner/certificates",
    )
    return cert, True
