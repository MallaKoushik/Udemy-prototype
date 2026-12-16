from django.conf import settings
from django.db import models
from django.utils.text import slugify


class Category(models.Model):
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True, default="")
    icon = models.CharField(max_length=60, default="BookOpen")
    parent = models.ForeignKey(
        "self", on_delete=models.SET_NULL, null=True, blank=True, related_name="subcategories"
    )
    is_featured = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "name"]
        verbose_name_plural = "Categories"

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Course(models.Model):
    LEVEL_CHOICES = (
        ("Beginner", "Beginner"),
        ("Intermediate", "Intermediate"),
        ("Advanced", "Advanced"),
        ("All Levels", "All Levels"),
    )
    STATUS_CHOICES = (
        ("draft", "Draft"),
        ("published", "Published"),
        ("archived", "Archived"),
    )

    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=280, unique=True)
    subtitle = models.CharField(max_length=350, blank=True, default="")
    description = models.TextField(blank=True, default="")
    category = models.ForeignKey(
        Category, on_delete=models.SET_NULL, null=True, related_name="courses"
    )
    subcategory = models.ForeignKey(
        Category, on_delete=models.SET_NULL, null=True, blank=True, related_name="subcategory_courses"
    )
    provider_name = models.CharField(max_length=150, default="VertexLearn Academy")
    thumbnail_url = models.CharField(max_length=500, blank=True, default="")
    preview_video_url = models.CharField(max_length=500, blank=True, default="")
    level = models.CharField(max_length=30, choices=LEVEL_CHOICES, default="All Levels")
    language = models.CharField(max_length=50, default="English")
    price = models.DecimalField(max_digits=10, decimal_places=2, default=49.99)
    original_price = models.DecimalField(max_digits=10, decimal_places=2, default=129.99)
    is_free = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft")
    is_featured = models.BooleanField(default=False)
    is_bestseller = models.BooleanField(default=False)
    is_trending = models.BooleanField(default=False)
    learning_objectives = models.JSONField(default=list)
    requirements = models.JSONField(default=list)
    target_audience = models.JSONField(default=list)
    skills = models.JSONField(default=list)
    duration_minutes = models.PositiveIntegerField(default=0)
    certificate_enabled = models.BooleanField(default=True)
    min_completion_pct = models.PositiveIntegerField(default=80)
    require_quiz_pass = models.BooleanField(default=True)
    rating_avg = models.DecimalField(max_digits=3, decimal_places=2, default=4.70)
    review_count = models.PositiveIntegerField(default=0)
    enrollment_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.title)[:240]
            slug = base
            counter = 1
            while Course.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug = f"{base}-{counter}"
                counter += 1
            self.slug = slug
        if self.is_free:
            self.price = 0
        super().save(*args, **kwargs)

    def recalculate_duration(self):
        total_secs = sum(
            lesson.duration_seconds or (lesson.duration_minutes * 60)
            for section in self.sections.all()
            for lesson in section.lessons.all()
        )
        self.duration_minutes = max(1, round(total_secs / 60)) if total_secs else 0
        self.save(update_fields=["duration_minutes"])

    def recalculate_ratings(self):
        visible = self.reviews.filter(is_visible=True)
        cnt = visible.count()
        if cnt:
            avg = sum(r.rating for r in visible) / cnt
            self.rating_avg = round(avg, 2)
            self.review_count = cnt
        else:
            self.rating_avg = 0
            self.review_count = 0
        self.save(update_fields=["rating_avg", "review_count"])

    def __str__(self):
        return self.title


class CourseSection(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="sections")
    title = models.CharField(max_length=255)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.course.title} - {self.title}"


class Lesson(models.Model):
    TYPE_CHOICES = (
        ("video", "Video"),
        ("text", "Article / Text"),
        ("quiz", "Quiz"),
        ("assignment", "Assignment"),
    )

    section = models.ForeignKey(CourseSection, on_delete=models.CASCADE, related_name="lessons")
    title = models.CharField(max_length=255)
    lesson_type = models.CharField(max_length=20, choices=TYPE_CHOICES, default="video")
    order = models.PositiveIntegerField(default=0)
    video_url = models.CharField(max_length=500, blank=True, default="")
    duration_minutes = models.PositiveIntegerField(default=8)
    duration_seconds = models.PositiveIntegerField(default=480)
    text_content = models.TextField(blank=True, default="")
    is_free_preview = models.BooleanField(default=False)
    is_mandatory = models.BooleanField(default=True)
    quiz = models.ForeignKey(
        "assessments.Quiz", on_delete=models.SET_NULL, null=True, blank=True, related_name="linked_lessons"
    )
    assignment = models.ForeignKey(
        "assessments.Assignment", on_delete=models.SET_NULL, null=True, blank=True, related_name="linked_lessons"
    )

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.title


class CourseResource(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="resources")
    lesson = models.ForeignKey(
        Lesson, on_delete=models.SET_NULL, null=True, blank=True, related_name="resources"
    )
    title = models.CharField(max_length=255)
    file_url = models.CharField(max_length=500)
    file_type = models.CharField(max_length=40, default="PDF")
    file_size_label = models.CharField(max_length=40, default="420 KB")
    created_at = models.DateTimeField(auto_now_add=True)


class Enrollment(models.Model):
    STATUS_CHOICES = (
        ("active", "Active"),
        ("completed", "Completed"),
        ("revoked", "Revoked"),
        ("archived", "Archived"),
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="enrollments"
    )
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="enrollments")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    progress_pct = models.FloatField(default=0.0)
    last_lesson = models.ForeignKey(
        Lesson, on_delete=models.SET_NULL, null=True, blank=True
    )
    enrolled_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    last_accessed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ("user", "course")
        ordering = ["-enrolled_at"]


class LessonProgress(models.Model):
    enrollment = models.ForeignKey(
        Enrollment, on_delete=models.CASCADE, related_name="lesson_progress"
    )
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE)
    is_completed = models.BooleanField(default=False)
    watched_seconds = models.PositiveIntegerField(default=0)
    last_position_seconds = models.PositiveIntegerField(default=0)
    completed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("enrollment", "lesson")


class WishlistItem(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wishlist"
    )
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="wishlisted_by")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "course")
        ordering = ["-created_at"]


class CourseReview(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="reviews")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reviews"
    )
    rating = models.PositiveSmallIntegerField(default=5)
    title = models.CharField(max_length=200, blank=True, default="")
    comment = models.TextField()
    is_visible = models.BooleanField(default=True)
    is_reported = models.BooleanField(default=False)
    is_demo = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("course", "user")
        ordering = ["-created_at"]


class CourseNote(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notes"
    )
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="notes")
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="notes")
    content = models.TextField()
    timestamp_seconds = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]


class LessonBookmark(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="bookmarks"
    )
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="bookmarks")
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="bookmarks")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "lesson")
        ordering = ["-created_at"]


class LearningActivity(models.Model):
    ACTIVITY_TYPES = (
        ("lesson_view", "Lesson View"),
        ("lesson_complete", "Lesson Completed"),
        ("quiz_attempt", "Quiz Attempt"),
        ("assignment_submit", "Assignment Submitted"),
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="learning_activities"
    )
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="learning_activities")
    lesson = models.ForeignKey(Lesson, on_delete=models.SET_NULL, null=True, blank=True)
    activity_type = models.CharField(max_length=40, choices=ACTIVITY_TYPES, default="lesson_view")
    duration_seconds = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class CourseAnnouncement(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="announcements")
    title = models.CharField(max_length=255)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class CareerPath(models.Model):
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True)
    subtitle = models.CharField(max_length=300)
    description = models.TextField(blank=True, default="")
    target_role = models.CharField(max_length=120)
    estimated_hours = models.PositiveIntegerField(default=40)
    courses = models.ManyToManyField(Course, related_name="career_paths", blank=True)
    badge_color = models.CharField(max_length=20, default="#6D28D9")

    class Meta:
        ordering = ["id"]
