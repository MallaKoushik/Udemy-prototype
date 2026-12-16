from datetime import timedelta
from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, views, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from core.permissions import IsSuperAdmin
from core.utils import check_and_issue_certificate, record_audit_log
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
from courses.serializers import (
    AdminCourseWriteSerializer,
    CareerPathSerializer,
    CategorySerializer,
    CourseAnnouncementSerializer,
    CourseDetailSerializer,
    CourseListSerializer,
    CourseNoteSerializer,
    CourseResourceSerializer,
    CourseReviewSerializer,
    CourseSectionSerializer,
    EnrollmentSerializer,
    LessonBookmarkSerializer,
    LessonSerializer,
)


def _user_course_context(request):
    ctx = {"request": request, "enrolled_course_ids": set(), "wishlist_course_ids": set()}
    if request.user and request.user.is_authenticated:
        ctx["enrolled_course_ids"] = set(
            Enrollment.objects.filter(user=request.user, status__in=["active", "completed"]).values_list(
                "course_id", flat=True
            )
        )
        ctx["wishlist_course_ids"] = set(
            WishlistItem.objects.filter(user=request.user).values_list("course_id", flat=True)
        )
    return ctx


class CategoryListView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        cats = Category.objects.filter(parent__isnull=True).prefetch_related("subcategories")
        return Response(CategorySerializer(cats, many=True).data)


class CareerPathListView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        paths = CareerPath.objects.prefetch_related("courses", "courses__category").all()
        ctx = _user_course_context(request)
        return Response(CareerPathSerializer(paths, many=True, context=ctx).data)


class PublicCourseViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = CourseListSerializer
    lookup_field = "slug"

    def get_queryset(self):
        qs = Course.objects.filter(status="published").select_related("category", "subcategory")
        params = self.request.query_params

        q = (params.get("q") or params.get("search") or "").strip()
        if q:
            qs = qs.filter(
                Q(title__icontains=q)
                | Q(subtitle__icontains=q)
                | Q(description__icontains=q)
                | Q(category__name__icontains=q)
                | Q(skills__icontains=q)
            )

        category_slug = params.get("category")
        if category_slug:
            qs = qs.filter(Q(category__slug=category_slug) | Q(subcategory__slug=category_slug))

        min_rating = params.get("min_rating")
        if min_rating:
            try:
                qs = qs.filter(rating_avg__gte=float(min_rating))
            except ValueError:
                pass

        price_type = params.get("price_type")
        if price_type == "free":
            qs = qs.filter(is_free=True)
        elif price_type == "paid":
            qs = qs.filter(is_free=False)

        min_price = params.get("min_price")
        if min_price:
            try:
                qs = qs.filter(price__gte=float(min_price))
            except ValueError:
                pass

        max_price = params.get("max_price")
        if max_price:
            try:
                qs = qs.filter(price__lte=float(max_price))
            except ValueError:
                pass

        level = params.get("level")
        if level and level != "All":
            qs = qs.filter(level=level)

        language = params.get("language")
        if language and language != "All":
            qs = qs.filter(language__iexact=language)

        duration = params.get("duration")
        if duration == "short":
            qs = qs.filter(duration_minutes__lte=180)
        elif duration == "medium":
            qs = qs.filter(duration_minutes__gt=180, duration_minutes__lte=600)
        elif duration == "long":
            qs = qs.filter(duration_minutes__gt=600)

        if params.get("featured") == "true":
            qs = qs.filter(is_featured=True)
        if params.get("bestseller") == "true":
            qs = qs.filter(is_bestseller=True)
        if params.get("trending") == "true":
            qs = qs.filter(is_trending=True)

        skill = params.get("skill")
        if skill:
            qs = qs.filter(skills__icontains=skill)

        sort = params.get("sort", "popular")
        if sort == "rating":
            qs = qs.order_by("-rating_avg", "-review_count")
        elif sort == "newest":
            qs = qs.order_by("-created_at")
        elif sort == "price_asc":
            qs = qs.order_by("price", "-rating_avg")
        elif sort == "price_desc":
            qs = qs.order_by("-price", "-rating_avg")
        elif sort == "bestseller":
            qs = qs.order_by("-is_bestseller", "-enrollment_count")
        else:
            qs = qs.order_by("-enrollment_count", "-rating_avg")

        return qs

    def get_serializer_context(self):
        return _user_course_context(self.request)

    def retrieve(self, request, *args, **kwargs):
        course = get_object_or_404(
            Course.objects.select_related("category", "subcategory").prefetch_related(
                "sections__lessons", "resources", "announcements"
            ),
            slug=kwargs.get("slug"),
        )
        if course.status != "published" and not (
            request.user.is_authenticated and request.user.role == "SUPER_ADMIN"
        ):
            return Response({"detail": "Course not found."}, status=status.HTTP_404_NOT_FOUND)

        ctx = _user_course_context(request)
        has_access = (
            course.id in ctx["enrolled_course_ids"]
            or (request.user.is_authenticated and request.user.role == "SUPER_ADMIN")
        )
        ctx["has_access"] = has_access

        in_cart = False
        if request.user.is_authenticated:
            from commerce.models import CartItem
            in_cart = CartItem.objects.filter(cart__user=request.user, course=course).exists()

        reviews = course.reviews.filter(is_visible=True).select_related("user")[:20]
        rating_breakdown = {
            str(star): course.reviews.filter(is_visible=True, rating=star).count()
            for star in [5, 4, 3, 2, 1]
        }
        related = (
            Course.objects.filter(status="published", category=course.category)
            .exclude(id=course.id)
            .order_by("-rating_avg")[:6]
        )

        data = CourseDetailSerializer(course, context=ctx).data
        data["in_cart"] = in_cart
        data["reviews"] = CourseReviewSerializer(reviews, many=True).data
        data["rating_breakdown"] = rating_breakdown
        data["related_courses"] = CourseListSerializer(related, many=True, context=ctx).data
        return Response(data)


class CourseSuggestionsView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        if not q:
            top_courses = Course.objects.filter(status="published").order_by("-enrollment_count")[:5]
            top_cats = Category.objects.filter(parent__isnull=True)[:5]
        else:
            top_courses = Course.objects.filter(
                status="published"
            ).filter(Q(title__icontains=q) | Q(skills__icontains=q))[:6]
            top_cats = Category.objects.filter(name__icontains=q)[:4]

        return Response({
            "courses": [
                {
                    "id": c.id,
                    "title": c.title,
                    "slug": c.slug,
                    "thumbnail_url": c.thumbnail_url,
                    "price": str(c.price),
                    "provider_name": c.provider_name,
                }
                for c in top_courses
            ],
            "categories": [{"id": cat.id, "name": cat.name, "slug": cat.slug} for cat in top_cats],
        })


class CourseReviewListCreateView(views.APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsAuthenticated()]

    def get(self, request, slug):
        course = get_object_or_404(Course, slug=slug)
        reviews = course.reviews.filter(is_visible=True).select_related("user")
        return Response(CourseReviewSerializer(reviews, many=True).data)

    def post(self, request, slug):
        course = get_object_or_404(Course, slug=slug)
        rating = int(request.data.get("rating", 5))
        if rating < 1 or rating > 5:
            return Response({"detail": "Rating must be between 1 and 5."}, status=status.HTTP_400_BAD_REQUEST)
        comment = (request.data.get("comment") or "").strip()
        if not comment:
            return Response({"detail": "Review comment is required."}, status=status.HTTP_400_BAD_REQUEST)

        review, _ = CourseReview.objects.update_or_create(
            course=course,
            user=request.user,
            defaults={
                "rating": rating,
                "title": (request.data.get("title") or "").strip(),
                "comment": comment,
                "is_visible": True,
                "is_demo": False,
            },
        )
        course.recalculate_ratings()
        return Response(CourseReviewSerializer(review).data, status=status.HTTP_201_CREATED)


# ------------------ LEARNER PORTAL ENDPOINTS ------------------

class LearnerDashboardView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        enrollments = (
            Enrollment.objects.filter(user=user, status__in=["active", "completed"])
            .select_related("course", "course__category", "last_lesson")
            .order_by("-last_accessed_at", "-enrolled_at")
        )
        enrolled_count = enrollments.count()
        completed_count = enrollments.filter(status="completed").count()

        total_watch_secs = (
            LearningActivity.objects.filter(user=user).aggregate(total=Sum("duration_seconds"))["total"] or 0
        )
        learning_hours = round(total_watch_secs / 3600, 1)

        # 7-day weekly activity series
        today = timezone.now().date()
        weekly_activity = []
        for i in range(6, -1, -1):
            day = today - timedelta(days=i)
            secs = (
                LearningActivity.objects.filter(user=user, created_at__date=day).aggregate(
                    total=Sum("duration_seconds")
                )["total"]
                or 0
            )
            weekly_activity.append({
                "date": day.strftime("%a"),
                "full_date": day.isoformat(),
                "minutes": round(secs / 60, 1),
            })

        from assessments.models import QuizAttempt
        from commerce.models import Certificate

        quiz_attempts = QuizAttempt.objects.filter(user=user).select_related("quiz", "quiz__course")[:5]
        avg_quiz_score = round(
            QuizAttempt.objects.filter(user=user).aggregate(avg=Avg("percentage"))["avg"] or 0, 1
        )
        certs_count = Certificate.objects.filter(user=user, is_revoked=False).count()

        enrolled_ids = list(enrollments.values_list("course_id", flat=True))
        recommended = (
            Course.objects.filter(status="published")
            .exclude(id__in=enrolled_ids)
            .order_by("-is_featured", "-rating_avg")[:6]
        )
        ctx = _user_course_context(request)

        return Response({
            "stats": {
                "enrolled_courses": enrolled_count,
                "completed_courses": completed_count,
                "in_progress_courses": max(0, enrolled_count - completed_count),
                "learning_hours": learning_hours,
                "avg_quiz_score": avg_quiz_score,
                "certificates_earned": certs_count,
            },
            "weekly_activity": weekly_activity,
            "continue_learning": EnrollmentSerializer(enrollments[:4], many=True, context=ctx).data,
            "recent_quizzes": [
                {
                    "id": a.id,
                    "quiz_title": a.quiz.title,
                    "course_title": a.quiz.course.title,
                    "percentage": a.percentage,
                    "passed": a.passed,
                    "submitted_at": a.submitted_at,
                }
                for a in quiz_attempts
            ],
            "recommended_courses": CourseListSerializer(recommended, many=True, context=ctx).data,
        })


class LearnerEnrollmentsView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        status_filter = request.query_params.get("status", "all")
        q = (request.query_params.get("q") or "").strip()

        qs = Enrollment.objects.filter(user=request.user).exclude(status="revoked").select_related(
            "course", "course__category", "last_lesson"
        )
        if status_filter == "in_progress":
            qs = qs.filter(status="active")
        elif status_filter == "completed":
            qs = qs.filter(status="completed")
        elif status_filter == "archived":
            qs = qs.filter(status="archived")
        else:
            qs = qs.exclude(status="archived")

        if q:
            qs = qs.filter(Q(course__title__icontains=q) | Q(course__category__name__icontains=q))

        ctx = _user_course_context(request)
        return Response(EnrollmentSerializer(qs, many=True, context=ctx).data)


class ArchiveEnrollmentView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        enrollment = get_object_or_404(Enrollment, pk=pk, user=request.user)
        if enrollment.status == "archived":
            enrollment.status = "completed" if enrollment.progress_pct >= 100 else "active"
        elif enrollment.status in ("active", "completed"):
            enrollment.status = "archived"
        enrollment.save(update_fields=["status"])
        return Response(EnrollmentSerializer(enrollment, context=_user_course_context(request)).data)


class CoursePlayerView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, slug):
        course = get_object_or_404(
            Course.objects.prefetch_related("sections__lessons", "resources", "announcements"),
            slug=slug,
        )
        enrollment = Enrollment.objects.filter(
            user=request.user, course=course, status__in=["active", "completed", "archived"]
        ).first()
        if not enrollment and request.user.role != "SUPER_ADMIN":
            return Response({"detail": "You are not enrolled in this course."}, status=status.HTTP_403_FORBIDDEN)

        progress_map = {}
        if enrollment:
            for lp in LessonProgress.objects.filter(enrollment=enrollment):
                progress_map[lp.lesson_id] = {
                    "is_completed": lp.is_completed,
                    "watched_seconds": lp.watched_seconds,
                    "last_position_seconds": lp.last_position_seconds,
                }

        from assessments.models import Assignment, AssignmentSubmission, Quiz, QuizAttempt

        quizzes = Quiz.objects.filter(course=course, is_published=True)
        assignments = Assignment.objects.filter(course=course)

        quiz_data = []
        for qz in quizzes:
            attempts = QuizAttempt.objects.filter(quiz=qz, user=request.user)
            quiz_data.append({
                "id": qz.id,
                "title": qz.title,
                "description": qz.description,
                "quiz_type": qz.quiz_type,
                "time_limit_minutes": qz.time_limit_minutes,
                "passing_score_pct": qz.passing_score_pct,
                "max_attempts": qz.max_attempts,
                "attempts_used": attempts.count(),
                "best_score": max([a.percentage for a in attempts], default=None),
                "passed": attempts.filter(passed=True).exists(),
            })

        assignment_data = []
        for asn in assignments:
            sub = AssignmentSubmission.objects.filter(assignment=asn, user=request.user).first()
            assignment_data.append({
                "id": asn.id,
                "title": asn.title,
                "instructions": asn.instructions,
                "max_marks": asn.max_marks,
                "passing_marks": asn.passing_marks,
                "submission": {
                    "id": sub.id,
                    "submission_text": sub.submission_text,
                    "attachment_url": sub.attachment_url,
                    "status": sub.status,
                    "score": sub.score,
                    "feedback": sub.feedback,
                    "submitted_at": sub.submitted_at,
                } if sub else None,
            })

        notes = CourseNote.objects.filter(user=request.user, course=course).select_related("lesson")
        bookmarks = LessonBookmark.objects.filter(user=request.user, course=course).values_list("lesson_id", flat=True)

        ctx = _user_course_context(request)
        ctx["has_access"] = True
        course_payload = CourseDetailSerializer(course, context=ctx).data

        from commerce.models import Certificate
        cert = Certificate.objects.filter(user=request.user, course=course).first()

        return Response({
            "course": course_payload,
            "enrollment": {
                "id": enrollment.id if enrollment else None,
                "status": enrollment.status if enrollment else "active",
                "progress_pct": enrollment.progress_pct if enrollment else 0,
                "last_lesson_id": enrollment.last_lesson_id if enrollment else None,
            },
            "lesson_progress": progress_map,
            "notes": CourseNoteSerializer(notes, many=True).data,
            "bookmarked_lesson_ids": list(bookmarks),
            "quizzes": quiz_data,
            "assignments": assignment_data,
            "certificate": {
                "certificate_id": cert.certificate_id,
                "issued_at": cert.issued_at,
                "is_revoked": cert.is_revoked,
            } if cert else None,
        })


class LessonProgressUpdateView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, lesson_id):
        lesson = get_object_or_404(Lesson.objects.select_related("section__course"), id=lesson_id)
        course = lesson.section.course
        enrollment = Enrollment.objects.filter(
            user=request.user, course=course, status__in=["active", "completed", "archived"]
        ).first()
        if not enrollment:
            return Response({"detail": "Not enrolled in this course."}, status=status.HTTP_403_FORBIDDEN)

        lp, _ = LessonProgress.objects.get_or_create(enrollment=enrollment, lesson=lesson)
        last_pos = int(request.data.get("last_position_seconds", lp.last_position_seconds) or 0)
        delta_watch = int(request.data.get("watched_delta_seconds", 0) or 0)
        mark_complete = request.data.get("is_completed")

        lp.last_position_seconds = max(0, last_pos)
        lp.watched_seconds += max(0, delta_watch)
        was_completed = lp.is_completed
        if mark_complete is True:
            lp.is_completed = True
            if not lp.completed_at:
                lp.completed_at = timezone.now()
        elif mark_complete is False:
            lp.is_completed = False
        lp.save()

        # Recalculate overall progress
        total_lessons = Lesson.objects.filter(section__course=course).count()
        completed_count = LessonProgress.objects.filter(enrollment=enrollment, is_completed=True).count()
        progress_pct = round((completed_count / total_lessons) * 100, 1) if total_lessons > 0 else 100.0

        enrollment.progress_pct = progress_pct
        enrollment.last_lesson = lesson
        enrollment.last_accessed_at = timezone.now()
        if progress_pct >= 100.0 and enrollment.status == "active":
            enrollment.status = "completed"
            enrollment.completed_at = timezone.now()
        enrollment.save()

        # Log learning activity
        if delta_watch > 0 or (mark_complete is True and not was_completed):
            LearningActivity.objects.create(
                user=request.user,
                course=course,
                lesson=lesson,
                activity_type="lesson_complete" if (mark_complete is True and not was_completed) else "lesson_view",
                duration_seconds=max(delta_watch, 30 if mark_complete else 0),
            )

        cert, newly_issued = check_and_issue_certificate(request.user, course)

        return Response({
            "lesson_id": lesson.id,
            "is_completed": lp.is_completed,
            "last_position_seconds": lp.last_position_seconds,
            "progress_pct": enrollment.progress_pct,
            "enrollment_status": enrollment.status,
            "certificate_issued": newly_issued,
            "certificate_id": cert.certificate_id if cert else None,
        })


class WishlistView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = WishlistItem.objects.filter(user=request.user).select_related("course", "course__category")
        courses = [item.course for item in items]
        ctx = _user_course_context(request)
        return Response(CourseListSerializer(courses, many=True, context=ctx).data)


class WishlistToggleView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        course_id = request.data.get("course_id")
        course = get_object_or_404(Course, id=course_id)
        item = WishlistItem.objects.filter(user=request.user, course=course).first()
        if item:
            item.delete()
            return Response({"in_wishlist": False, "detail": "Removed from wishlist."})
        WishlistItem.objects.create(user=request.user, course=course)
        return Response({"in_wishlist": True, "detail": "Added to wishlist."}, status=status.HTTP_201_CREATED)


class CourseNoteViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = CourseNoteSerializer
    pagination_class = None

    def get_queryset(self):
        qs = CourseNote.objects.filter(user=self.request.user).select_related("course", "lesson")
        course_id = self.request.query_params.get("course")
        q = (self.request.query_params.get("q") or "").strip()
        if course_id:
            qs = qs.filter(course_id=course_id)
        if q:
            qs = qs.filter(Q(content__icontains=q) | Q(course__title__icontains=q) | Q(lesson__title__icontains=q))
        return qs

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class BookmarkListToggleView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        bookmarks = LessonBookmark.objects.filter(user=request.user).select_related("course", "lesson")
        return Response(LessonBookmarkSerializer(bookmarks, many=True).data)

    def post(self, request):
        lesson_id = request.data.get("lesson_id")
        lesson = get_object_or_404(Lesson.objects.select_related("section__course"), id=lesson_id)
        existing = LessonBookmark.objects.filter(user=request.user, lesson=lesson).first()
        if existing:
            existing.delete()
            return Response({"bookmarked": False, "detail": "Bookmark removed."})
        LessonBookmark.objects.create(user=request.user, course=lesson.section.course, lesson=lesson)
        return Response({"bookmarked": True, "detail": "Lesson bookmarked."}, status=status.HTTP_201_CREATED)


# ------------------ SUPER ADMIN COURSE & CURRICULUM MANAGEMENT ------------------

class AdminCategoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = CategorySerializer
    queryset = Category.objects.all()
    pagination_class = None

    def perform_create(self, serializer):
        cat = serializer.save()
        record_audit_log(self.request.user, "CATEGORY_CREATED", "Category", cat.id, cat.name, request=self.request)

    def perform_update(self, serializer):
        cat = serializer.save()
        record_audit_log(self.request.user, "CATEGORY_UPDATED", "Category", cat.id, cat.name, request=self.request)

    def perform_destroy(self, instance):
        record_audit_log(self.request.user, "CATEGORY_DELETED", "Category", instance.id, instance.name, request=self.request)
        instance.delete()


class AdminCourseViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    queryset = Course.objects.select_related("category", "subcategory").prefetch_related("sections__lessons", "resources")
    filterset_fields = ["status", "category", "level", "is_featured", "is_bestseller"]
    search_fields = ["title", "subtitle", "provider_name"]

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return AdminCourseWriteSerializer
        if self.action == "retrieve":
            return CourseDetailSerializer
        return CourseListSerializer

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["has_access"] = True
        return ctx

    def perform_create(self, serializer):
        course = serializer.save()
        record_audit_log(self.request.user, "COURSE_CREATED", "Course", course.id, course.title, request=self.request)

    def perform_update(self, serializer):
        course = serializer.save()
        record_audit_log(self.request.user, "COURSE_UPDATED", "Course", course.id, course.title, request=self.request)

    def destroy(self, request, *args, **kwargs):
        course = self.get_object()
        if course.enrollments.exists():
            return Response(
                {"detail": "Cannot delete a course with active enrollments. Archive it instead."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        record_audit_log(request.user, "COURSE_DELETED", "Course", course.id, course.title, request=request)
        course.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def set_status(self, request, pk=None):
        course = self.get_object()
        new_status = request.data.get("status")
        if new_status not in ("draft", "published", "archived"):
            return Response({"detail": "Invalid status."}, status=status.HTTP_400_BAD_REQUEST)
        course.status = new_status
        course.save(update_fields=["status", "updated_at"])
        record_audit_log(
            request.user, f"COURSE_{new_status.upper()}", "Course", course.id, course.title, request=request
        )
        return Response(CourseListSerializer(course).data)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        source = self.get_object()
        with transaction.atomic():
            clone = Course.objects.create(
                title=f"{source.title} (Copy)",
                subtitle=source.subtitle,
                description=source.description,
                category=source.category,
                subcategory=source.subcategory,
                provider_name=source.provider_name,
                thumbnail_url=source.thumbnail_url,
                preview_video_url=source.preview_video_url,
                level=source.level,
                language=source.language,
                price=source.price,
                original_price=source.original_price,
                is_free=source.is_free,
                status="draft",
                learning_objectives=list(source.learning_objectives),
                requirements=list(source.requirements),
                target_audience=list(source.target_audience),
                skills=list(source.skills),
                duration_minutes=source.duration_minutes,
                certificate_enabled=source.certificate_enabled,
                min_completion_pct=source.min_completion_pct,
                require_quiz_pass=source.require_quiz_pass,
            )
            for sec in source.sections.all():
                new_sec = CourseSection.objects.create(course=clone, title=sec.title, order=sec.order)
                for lsn in sec.lessons.all():
                    Lesson.objects.create(
                        section=new_sec,
                        title=lsn.title,
                        lesson_type=lsn.lesson_type,
                        order=lsn.order,
                        video_url=lsn.video_url,
                        duration_minutes=lsn.duration_minutes,
                        duration_seconds=lsn.duration_seconds,
                        text_content=lsn.text_content,
                        is_free_preview=lsn.is_free_preview,
                        is_mandatory=lsn.is_mandatory,
                    )
        record_audit_log(request.user, "COURSE_DUPLICATED", "Course", clone.id, clone.title, request=request)
        return Response(CourseListSerializer(clone).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def curriculum(self, request, pk=None):
        course = self.get_object()
        sections = course.sections.prefetch_related("lessons").all()
        return Response({
            "course_id": course.id,
            "course_title": course.title,
            "sections": CourseSectionSerializer(sections, many=True).data,
            "resources": CourseResourceSerializer(course.resources.all(), many=True).data,
            "announcements": CourseAnnouncementSerializer(course.announcements.all(), many=True).data,
        })

    @action(detail=True, methods=["post"])
    def reorder_sections(self, request, pk=None):
        course = self.get_object()
        ordered_ids = request.data.get("section_ids", [])
        for idx, sec_id in enumerate(ordered_ids):
            CourseSection.objects.filter(id=sec_id, course=course).update(order=idx + 1)
        return Response({"detail": "Sections reordered."})

    @action(detail=True, methods=["post"])
    def reorder_lessons(self, request, pk=None):
        section_id = request.data.get("section_id")
        ordered_ids = request.data.get("lesson_ids", [])
        for idx, lsn_id in enumerate(ordered_ids):
            Lesson.objects.filter(id=lsn_id).update(section_id=section_id, order=idx + 1)
        return Response({"detail": "Lessons reordered."})


class AdminSectionViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = CourseSectionSerializer
    queryset = CourseSection.objects.all()
    pagination_class = None


class AdminLessonViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = LessonSerializer
    queryset = Lesson.objects.all()
    pagination_class = None

    def perform_create(self, serializer):
        lesson = serializer.save()
        lesson.section.course.recalculate_duration()

    def perform_update(self, serializer):
        lesson = serializer.save()
        lesson.section.course.recalculate_duration()

    def perform_destroy(self, instance):
        course = instance.section.course
        instance.delete()
        course.recalculate_duration()


class AdminResourceViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = CourseResourceSerializer
    queryset = CourseResource.objects.all()
    pagination_class = None


class AdminAnnouncementViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = CourseAnnouncementSerializer
    queryset = CourseAnnouncement.objects.all()
    pagination_class = None


class AdminReviewViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = CourseReviewSerializer
    queryset = CourseReview.objects.select_related("course", "user").all()
    filterset_fields = ["is_visible", "is_reported", "rating"]
    search_fields = ["course__title", "user__email", "comment"]

    @action(detail=True, methods=["post"])
    def toggle_visibility(self, request, pk=None):
        review = self.get_object()
        review.is_visible = not review.is_visible
        review.save(update_fields=["is_visible"])
        review.course.recalculate_ratings()
        record_audit_log(
            request.user,
            "REVIEW_VISIBILITY_CHANGED",
            "CourseReview",
            review.id,
            f"{review.course.title} (visible={review.is_visible})",
            request=request,
        )
        return Response(CourseReviewSerializer(review).data)

    @action(detail=True, methods=["post"])
    def clear_report(self, request, pk=None):
        review = self.get_object()
        review.is_reported = False
        review.save(update_fields=["is_reported"])
        return Response(CourseReviewSerializer(review).data)
