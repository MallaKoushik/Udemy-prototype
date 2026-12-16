from rest_framework import serializers
from services.storage import get_storage_service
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


class SubCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug", "description", "icon", "parent", "is_featured", "display_order"]


class CategorySerializer(serializers.ModelSerializer):
    subcategories = SubCategorySerializer(many=True, read_only=True)
    course_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "icon",
            "parent",
            "is_featured",
            "display_order",
            "subcategories",
            "course_count",
        ]

    def get_course_count(self, obj):
        return obj.courses.filter(status="published").count()


class LessonSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lesson
        fields = [
            "id",
            "section",
            "title",
            "lesson_type",
            "order",
            "video_url",
            "duration_minutes",
            "duration_seconds",
            "text_content",
            "is_free_preview",
            "is_mandatory",
            "quiz",
            "assignment",
        ]


class PublicLessonSerializer(serializers.ModelSerializer):
    """Hides paid video URLs and article text unless free preview is enabled."""

    video_url = serializers.SerializerMethodField()
    text_content = serializers.SerializerMethodField()

    class Meta:
        model = Lesson
        fields = [
            "id",
            "title",
            "lesson_type",
            "order",
            "video_url",
            "duration_minutes",
            "duration_seconds",
            "text_content",
            "is_free_preview",
            "is_mandatory",
            "quiz",
            "assignment",
        ]

    def get_video_url(self, obj):
        if obj.is_free_preview or self.context.get("has_access"):
            return get_storage_service().resolve_access_url(obj.video_url)
        return ""

    def get_text_content(self, obj):
        if obj.is_free_preview or self.context.get("has_access"):
            return obj.text_content
        return ""


class CourseSectionSerializer(serializers.ModelSerializer):
    lessons = LessonSerializer(many=True, read_only=True)

    class Meta:
        model = CourseSection
        fields = ["id", "course", "title", "order", "lessons"]


class PublicCourseSectionSerializer(serializers.ModelSerializer):
    lessons = PublicLessonSerializer(many=True, read_only=True)

    class Meta:
        model = CourseSection
        fields = ["id", "title", "order", "lessons"]


class CourseResourceSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = CourseResource
        fields = ["id", "course", "lesson", "title", "file_url", "file_type", "file_size_label", "created_at"]

    def get_file_url(self, obj):
        if self.context.get("has_access", False):
            return get_storage_service().resolve_access_url(obj.file_url)
        return ""


class CourseReviewSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_avatar = serializers.CharField(source="user.avatar_url", read_only=True)
    course_title = serializers.CharField(source="course.title", read_only=True)

    class Meta:
        model = CourseReview
        fields = [
            "id",
            "course",
            "course_title",
            "user",
            "user_name",
            "user_avatar",
            "rating",
            "title",
            "comment",
            "is_visible",
            "is_reported",
            "is_demo",
            "created_at",
        ]
        read_only_fields = ["id", "user", "created_at"]


class CourseAnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseAnnouncement
        fields = ["id", "course", "title", "content", "created_at"]


class CourseListSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True, default="")
    category_slug = serializers.CharField(source="category.slug", read_only=True, default="")
    lesson_count = serializers.SerializerMethodField()
    section_count = serializers.SerializerMethodField()
    is_enrolled = serializers.SerializerMethodField()
    in_wishlist = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = [
            "id",
            "title",
            "slug",
            "subtitle",
            "category",
            "category_name",
            "category_slug",
            "provider_name",
            "thumbnail_url",
            "preview_video_url",
            "level",
            "language",
            "price",
            "original_price",
            "is_free",
            "status",
            "is_featured",
            "is_bestseller",
            "is_trending",
            "learning_objectives",
            "skills",
            "duration_minutes",
            "certificate_enabled",
            "rating_avg",
            "review_count",
            "enrollment_count",
            "lesson_count",
            "section_count",
            "is_enrolled",
            "in_wishlist",
            "created_at",
            "updated_at",
        ]

    def get_lesson_count(self, obj):
        return Lesson.objects.filter(section__course=obj).count()

    def get_section_count(self, obj):
        return obj.sections.count()

    def get_is_enrolled(self, obj):
        enrolled_ids = self.context.get("enrolled_course_ids")
        if enrolled_ids is not None:
            return obj.id in enrolled_ids
        return False

    def get_in_wishlist(self, obj):
        wishlist_ids = self.context.get("wishlist_course_ids")
        if wishlist_ids is not None:
            return obj.id in wishlist_ids
        return False


class CourseDetailSerializer(CourseListSerializer):
    sections = PublicCourseSectionSerializer(many=True, read_only=True)
    resources = CourseResourceSerializer(many=True, read_only=True)
    announcements = CourseAnnouncementSerializer(many=True, read_only=True)
    preview_video_url = serializers.SerializerMethodField()

    class Meta(CourseListSerializer.Meta):
        fields = CourseListSerializer.Meta.fields + [
            "description",
            "subcategory",
            "requirements",
            "target_audience",
            "min_completion_pct",
            "require_quiz_pass",
            "sections",
            "resources",
            "announcements",
        ]

    def get_preview_video_url(self, obj):
        return get_storage_service().resolve_access_url(obj.preview_video_url)


class AdminCourseWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Course
        fields = "__all__"
        read_only_fields = ["id", "rating_avg", "review_count", "enrollment_count", "created_at", "updated_at"]
        extra_kwargs = {
            "slug": {"required": False, "allow_blank": True},
        }


class EnrollmentSerializer(serializers.ModelSerializer):
    course = CourseListSerializer(read_only=True)
    last_lesson_title = serializers.CharField(source="last_lesson.title", read_only=True, default="")

    class Meta:
        model = Enrollment
        fields = [
            "id",
            "course",
            "status",
            "progress_pct",
            "last_lesson",
            "last_lesson_title",
            "enrolled_at",
            "completed_at",
            "last_accessed_at",
        ]


class CourseNoteSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)
    course_slug = serializers.CharField(source="course.slug", read_only=True)
    lesson_title = serializers.CharField(source="lesson.title", read_only=True)

    class Meta:
        model = CourseNote
        fields = [
            "id",
            "course",
            "course_title",
            "course_slug",
            "lesson",
            "lesson_title",
            "content",
            "timestamp_seconds",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class LessonBookmarkSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)
    course_slug = serializers.CharField(source="course.slug", read_only=True)
    lesson_title = serializers.CharField(source="lesson.title", read_only=True)

    class Meta:
        model = LessonBookmark
        fields = ["id", "course", "course_slug", "course_title", "lesson", "lesson_title", "created_at"]


class CareerPathSerializer(serializers.ModelSerializer):
    courses = CourseListSerializer(many=True, read_only=True)

    class Meta:
        model = CareerPath
        fields = ["id", "title", "slug", "subtitle", "description", "target_role", "estimated_hours", "badge_color", "courses"]


class LearningActivitySerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_email = serializers.CharField(source="user.email", read_only=True)
    course_title = serializers.CharField(source="course.title", read_only=True)
    lesson_title = serializers.CharField(source="lesson.title", read_only=True, default="")

    class Meta:
        model = LearningActivity
        fields = [
            "id",
            "user",
            "user_name",
            "user_email",
            "course",
            "course_title",
            "lesson",
            "lesson_title",
            "activity_type",
            "duration_seconds",
            "created_at",
        ]
