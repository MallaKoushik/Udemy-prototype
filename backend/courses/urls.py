from django.urls import include, path
from rest_framework.routers import DefaultRouter
from courses.views import (
    AdminAnnouncementViewSet,
    AdminCategoryViewSet,
    AdminCourseViewSet,
    AdminLessonViewSet,
    AdminResourceViewSet,
    AdminReviewViewSet,
    AdminSectionViewSet,
    ArchiveEnrollmentView,
    BookmarkListToggleView,
    CareerPathListView,
    CategoryListView,
    CourseNoteViewSet,
    CoursePlayerView,
    CourseReviewListCreateView,
    CourseSuggestionsView,
    LearnerDashboardView,
    LearnerEnrollmentsView,
    LessonProgressUpdateView,
    PublicCourseViewSet,
    WishlistToggleView,
    WishlistView,
)

router = DefaultRouter()
router.register("courses", PublicCourseViewSet, basename="public-courses")
router.register("learner/notes", CourseNoteViewSet, basename="learner-notes")
router.register("admin/categories", AdminCategoryViewSet, basename="admin-categories")
router.register("admin/courses", AdminCourseViewSet, basename="admin-courses")
router.register("admin/sections", AdminSectionViewSet, basename="admin-sections")
router.register("admin/lessons", AdminLessonViewSet, basename="admin-lessons")
router.register("admin/resources", AdminResourceViewSet, basename="admin-resources")
router.register("admin/announcements", AdminAnnouncementViewSet, basename="admin-announcements")
router.register("admin/reviews", AdminReviewViewSet, basename="admin-reviews")

urlpatterns = [
    path("categories/", CategoryListView.as_view(), name="public-categories"),
    path("career-paths/", CareerPathListView.as_view(), name="career-paths"),
    path("courses/suggestions/", CourseSuggestionsView.as_view(), name="course-suggestions"),
    path("courses/<slug:slug>/reviews/", CourseReviewListCreateView.as_view(), name="course-reviews"),
    path("learner/dashboard/", LearnerDashboardView.as_view(), name="learner-dashboard"),
    path("learner/enrollments/", LearnerEnrollmentsView.as_view(), name="learner-enrollments"),
    path("learner/enrollments/<int:pk>/archive/", ArchiveEnrollmentView.as_view(), name="learner-enrollment-archive"),
    path("learner/courses/<slug:slug>/player/", CoursePlayerView.as_view(), name="course-player"),
    path("learner/lessons/<int:lesson_id>/progress/", LessonProgressUpdateView.as_view(), name="lesson-progress"),
    path("learner/wishlist/", WishlistView.as_view(), name="learner-wishlist"),
    path("learner/wishlist/toggle/", WishlistToggleView.as_view(), name="learner-wishlist-toggle"),
    path("learner/bookmarks/", BookmarkListToggleView.as_view(), name="learner-bookmarks"),
    path("", include(router.urls)),
]
