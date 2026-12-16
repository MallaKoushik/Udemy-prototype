from django.urls import include, path
from rest_framework.routers import DefaultRouter
from assessments.views import (
    AdminAssignmentSubmissionViewSet,
    AdminAssignmentViewSet,
    AdminQuestionViewSet,
    AdminQuizViewSet,
    LearnerAssessmentsOverviewView,
    LearnerAssignmentSubmitView,
    LearnerQuizDetailView,
    LearnerQuizSubmitView,
)

router = DefaultRouter()
router.register("admin/quizzes", AdminQuizViewSet, basename="admin-quizzes")
router.register("admin/questions", AdminQuestionViewSet, basename="admin-questions")
router.register("admin/assignments", AdminAssignmentViewSet, basename="admin-assignments")
router.register("admin/submissions", AdminAssignmentSubmissionViewSet, basename="admin-submissions")

urlpatterns = [
    path("learner/assessments/", LearnerAssessmentsOverviewView.as_view(), name="learner-assessments"),
    path("learner/quizzes/<int:quiz_id>/", LearnerQuizDetailView.as_view(), name="learner-quiz-detail"),
    path("learner/quizzes/<int:quiz_id>/submit/", LearnerQuizSubmitView.as_view(), name="learner-quiz-submit"),
    path("learner/assignments/<int:assignment_id>/submit/", LearnerAssignmentSubmitView.as_view(), name="learner-assignment-submit"),
    path("", include(router.urls)),
]
