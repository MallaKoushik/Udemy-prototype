import uuid
from datetime import timedelta
from django.conf import settings
from django.db.models import Q
from django.utils import timezone
from rest_framework import status, views, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from core.permissions import IsSuperAdmin
from core.utils import create_notification, record_audit_log
from services.storage import StorageBackendError, StorageValidationError, get_storage_service
from users.models import User
from users.serializers import RegisterSerializer, UserSerializer


def _tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserSerializer(user).data,
    }


class RegisterView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        token = uuid.uuid4().hex
        user.email_verification_token = token
        user.last_active_at = timezone.now()
        user.save(update_fields=["email_verification_token", "last_active_at"])

        create_notification(
            user=user,
            title="Welcome to the Learning Platform!",
            message="Your learner account is ready. Verify your email or explore our course catalog to begin.",
            category="system",
            link="/courses",
        )

        payload = _tokens_for_user(user)
        if settings.DEMO_MODE:
            payload["demo_verification_token"] = token
        return Response(payload, status=status.HTTP_201_CREATED)


class LoginView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        identifier = (request.data.get("email") or request.data.get("username") or "").strip()
        password = request.data.get("password") or ""
        expected_role = request.data.get("expected_role")

        if not identifier or not password:
            return Response({"detail": "Email and password are required."}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(Q(email__iexact=identifier) | Q(username__iexact=identifier)).first()
        if not user or not user.check_password(password):
            return Response({"detail": "Invalid email or password."}, status=status.HTTP_401_UNAUTHORIZED)
        if not user.is_active:
            return Response({"detail": "This account has been deactivated. Contact administrator."}, status=status.HTTP_403_FORBIDDEN)
        if expected_role and user.role != expected_role:
            return Response(
                {"detail": f"This portal requires a {expected_role.replace('_', ' ').title()} account."},
                status=status.HTTP_403_FORBIDDEN,
            )

        user.last_active_at = timezone.now()
        user.save(update_fields=["last_active_at"])
        return Response(_tokens_for_user(user))


class DemoLoginView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not settings.DEMO_MODE:
            return Response(
                {"detail": "Demo authentication is disabled in production."},
                status=status.HTTP_403_FORBIDDEN,
            )

        role = request.data.get("role", User.ROLE_LEARNER)
        if role == User.ROLE_SUPER_ADMIN:
            user = User.objects.filter(role=User.ROLE_SUPER_ADMIN, is_active=True).order_by("id").first()
        else:
            user = User.objects.filter(email="learner@vertexlearn.demo").first() or User.objects.filter(
                role=User.ROLE_LEARNER, is_active=True
            ).order_by("id").first()

        if not user:
            return Response({"detail": "Demo account not seeded."}, status=status.HTTP_404_NOT_FOUND)

        user.last_active_at = timezone.now()
        user.save(update_fields=["last_active_at"])
        return Response(_tokens_for_user(user))


class VerifyEmailView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token = request.data.get("token", "").strip()
        if not token:
            return Response({"detail": "Verification token is required."}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.filter(email_verification_token=token).first()
        if not user:
            return Response({"detail": "Invalid or expired verification token."}, status=status.HTTP_400_BAD_REQUEST)
        user.is_email_verified = True
        user.email_verification_token = ""
        user.save(update_fields=["is_email_verified", "email_verification_token"])
        return Response({"detail": "Email verified successfully.", "user": UserSerializer(user).data})


class ForgotPasswordView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        user = User.objects.filter(email__iexact=email).first()
        if not user:
            return Response({"detail": "If an account exists for that email, a reset token has been generated."})

        token = uuid.uuid4().hex[:24]
        user.password_reset_token = token
        user.password_reset_expires = timezone.now() + timedelta(hours=2)
        user.save(update_fields=["password_reset_token", "password_reset_expires"])

        resp = {"detail": "Password reset instructions generated."}
        if settings.DEMO_MODE:
            resp["demo_reset_token"] = token
        return Response(resp)


class ResetPasswordView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        token = (request.data.get("token") or "").strip()
        new_password = request.data.get("new_password") or ""
        if len(new_password) < 6:
            return Response({"detail": "Password must be at least 6 characters."}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(
            password_reset_token=token, password_reset_expires__gte=timezone.now()
        ).first()
        if not user:
            return Response({"detail": "Invalid or expired reset token."}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.password_reset_token = ""
        user.password_reset_expires = None
        user.save()
        return Response({"detail": "Password has been reset successfully. You can now log in."})


class MeView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AvatarUploadView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        file_obj = request.FILES.get("file")
        if not file_obj:
            return Response({"detail": "No image file provided."}, status=status.HTTP_400_BAD_REQUEST)
        storage = get_storage_service()
        try:
            saved = storage.save_file(file_obj, folder="avatars")
        except StorageValidationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except StorageBackendError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        request.user.avatar_url = saved["file_url"]
        request.user.save(update_fields=["avatar_url"])
        return Response({"avatar_url": storage.resolve_access_url(saved["file_url"]), "user": UserSerializer(request.user).data})


class ChangePasswordView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        current_password = request.data.get("current_password") or ""
        new_password = request.data.get("new_password") or ""
        if not request.user.check_password(current_password):
            return Response({"detail": "Current password is incorrect."}, status=status.HTTP_400_BAD_REQUEST)
        if len(new_password) < 6:
            return Response({"detail": "New password must be at least 6 characters."}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(new_password)
        request.user.save()
        return Response({"detail": "Password changed successfully."})


class AdminLearnerViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = UserSerializer
    filterset_fields = ["is_active"]
    search_fields = ["email", "username", "first_name", "last_name", "organization"]

    def get_queryset(self):
        return User.objects.filter(role=User.ROLE_LEARNER).order_by("-created_at")

    def retrieve(self, request, *args, **kwargs):
        learner = self.get_object()
        from courses.models import Enrollment
        from commerce.models import Order, Certificate
        from assessments.models import QuizAttempt

        enrollments = Enrollment.objects.filter(user=learner).select_related("course")
        orders = Order.objects.filter(user=learner).prefetch_related("items", "payments")
        attempts = QuizAttempt.objects.filter(user=learner).select_related("quiz", "quiz__course")
        certs = Certificate.objects.filter(user=learner)

        return Response({
            "learner": UserSerializer(learner).data,
            "enrollments": [
                {
                    "id": e.id,
                    "course_id": e.course_id,
                    "course_title": e.course.title,
                    "course_slug": e.course.slug,
                    "status": e.status,
                    "progress_pct": e.progress_pct,
                    "enrolled_at": e.enrolled_at,
                    "last_accessed_at": e.last_accessed_at,
                }
                for e in enrollments
            ],
            "orders": [
                {
                    "id": o.id,
                    "order_number": o.order_number,
                    "total_amount": str(o.total_amount),
                    "status": o.status,
                    "created_at": o.created_at,
                }
                for o in orders
            ],
            "quiz_attempts": [
                {
                    "id": a.id,
                    "quiz_title": a.quiz.title,
                    "course_title": a.quiz.course.title,
                    "percentage": a.percentage,
                    "passed": a.passed,
                    "submitted_at": a.submitted_at,
                }
                for a in attempts
            ],
            "certificates": [
                {
                    "id": c.id,
                    "certificate_id": c.certificate_id,
                    "course_title": c.course_title,
                    "issued_at": c.issued_at,
                    "is_revoked": c.is_revoked,
                }
                for c in certs
            ],
        })

    @action(detail=True, methods=["post"])
    def toggle_active(self, request, pk=None):
        learner = self.get_object()
        learner.is_active = not learner.is_active
        learner.save(update_fields=["is_active"])
        record_audit_log(
            request.user,
            "LEARNER_ACTIVATED" if learner.is_active else "LEARNER_DEACTIVATED",
            "User",
            learner.id,
            learner.email,
            request=request,
        )
        return Response(UserSerializer(learner).data)

    @action(detail=True, methods=["post"])
    def enroll(self, request, pk=None):
        from courses.models import Course, Enrollment

        learner = self.get_object()
        course_id = request.data.get("course_id")
        course = Course.objects.filter(id=course_id).first()
        if not course:
            return Response({"detail": "Course not found."}, status=status.HTTP_404_NOT_FOUND)

        enrollment, created = Enrollment.objects.get_or_create(
            user=learner, course=course, defaults={"status": "active"}
        )
        if not created and enrollment.status == "revoked":
            enrollment.status = "active"
            enrollment.save(update_fields=["status"])
        if created:
            course.enrollment_count += 1
            course.save(update_fields=["enrollment_count"])

        create_notification(
            learner,
            "Enrolled in Course",
            f"An administrator has granted you access to '{course.title}'.",
            category="course",
            link=f"/learn/{course.slug}",
        )
        record_audit_log(
            request.user,
            "MANUAL_ENROLLMENT",
            "Enrollment",
            enrollment.id,
            f"{learner.email} -> {course.title}",
            request=request,
        )
        return Response({"detail": "Learner enrolled successfully.", "enrollment_id": enrollment.id})

    @action(detail=True, methods=["post"])
    def revoke_enrollment(self, request, pk=None):
        from courses.models import Enrollment

        learner = self.get_object()
        course_id = request.data.get("course_id")
        enrollment = Enrollment.objects.filter(user=learner, course_id=course_id).first()
        if not enrollment:
            return Response({"detail": "Enrollment not found."}, status=status.HTTP_404_NOT_FOUND)
        enrollment.status = "revoked"
        enrollment.save(update_fields=["status"])
        record_audit_log(
            request.user,
            "ENROLLMENT_REVOKED",
            "Enrollment",
            enrollment.id,
            f"{learner.email} -> {enrollment.course.title}",
            request=request,
        )
        return Response({"detail": "Course access revoked."})

    @action(detail=False, methods=["get"])
    def export(self, request):
        import csv
        from django.http import HttpResponse

        resp = HttpResponse(content_type="text/csv")
        resp["Content-Disposition"] = 'attachment; filename="learners_export.csv"'
        writer = csv.writer(resp)
        writer.writerow(["ID", "Name", "Email", "Organization", "Active", "Verified", "Joined"])
        for u in self.filter_queryset(self.get_queryset()):
            writer.writerow([u.id, u.full_name, u.email, u.organization, u.is_active, u.is_email_verified, u.created_at.isoformat()])
        return resp
