from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, views, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from assessments.models import (
    Assignment,
    AssignmentSubmission,
    Question,
    Quiz,
    QuizAttempt,
)
from assessments.serializers import (
    AdminQuestionSerializer,
    AssignmentSerializer,
    AssignmentSubmissionSerializer,
    QuizAttemptSerializer,
    QuizDetailLearnerSerializer,
    QuizSerializer,
)
from core.permissions import IsSuperAdmin
from core.utils import check_and_issue_certificate, create_notification, record_audit_log
from courses.models import Enrollment, LearningActivity


class LearnerAssessmentsOverviewView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        enrolled_course_ids = Enrollment.objects.filter(
            user=request.user, status__in=["active", "completed", "archived"]
        ).values_list("course_id", flat=True)

        quizzes = Quiz.objects.filter(course_id__in=enrolled_course_ids, is_published=True).select_related("course")
        quiz_list = []
        for qz in quizzes:
            attempts = QuizAttempt.objects.filter(quiz=qz, user=request.user)
            quiz_list.append({
                "id": qz.id,
                "title": qz.title,
                "description": qz.description,
                "course_id": qz.course_id,
                "course_title": qz.course.title,
                "course_slug": qz.course.slug,
                "quiz_type": qz.quiz_type,
                "time_limit_minutes": qz.time_limit_minutes,
                "passing_score_pct": qz.passing_score_pct,
                "max_attempts": qz.max_attempts,
                "question_count": qz.questions.count(),
                "attempts_used": attempts.count(),
                "best_score": max([a.percentage for a in attempts], default=None),
                "passed": attempts.filter(passed=True).exists(),
            })

        assignments = Assignment.objects.filter(course_id__in=enrolled_course_ids).select_related("course")
        assignment_list = []
        for asn in assignments:
            sub = AssignmentSubmission.objects.filter(assignment=asn, user=request.user).first()
            assignment_list.append({
                "id": asn.id,
                "title": asn.title,
                "instructions": asn.instructions,
                "course_id": asn.course_id,
                "course_title": asn.course.title,
                "course_slug": asn.course.slug,
                "max_marks": asn.max_marks,
                "passing_marks": asn.passing_marks,
                "submission": AssignmentSubmissionSerializer(sub).data if sub else None,
            })

        recent_attempts = QuizAttempt.objects.filter(user=request.user).select_related("quiz", "quiz__course")[:15]
        return Response({
            "quizzes": quiz_list,
            "assignments": assignment_list,
            "attempt_history": QuizAttemptSerializer(recent_attempts, many=True).data,
        })


class LearnerQuizDetailView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, quiz_id):
        quiz = get_object_or_404(Quiz.objects.prefetch_related("questions__options"), id=quiz_id)
        if request.user.role != "SUPER_ADMIN":
            enrolled = Enrollment.objects.filter(
                user=request.user, course=quiz.course, status__in=["active", "completed", "archived"]
            ).exists()
            if not enrolled:
                return Response({"detail": "Enroll in this course to access the quiz."}, status=status.HTTP_403_FORBIDDEN)

        attempts = QuizAttempt.objects.filter(quiz=quiz, user=request.user)
        return Response({
            "quiz": QuizDetailLearnerSerializer(quiz).data,
            "attempts": QuizAttemptSerializer(attempts, many=True).data,
        })


class LearnerQuizSubmitView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, quiz_id):
        quiz = get_object_or_404(Quiz.objects.prefetch_related("questions__options"), id=quiz_id)
        if request.user.role != "SUPER_ADMIN":
            enrolled = Enrollment.objects.filter(
                user=request.user, course=quiz.course, status__in=["active", "completed", "archived"]
            ).exists()
            if not enrolled:
                return Response({"detail": "Enroll in this course first."}, status=status.HTTP_403_FORBIDDEN)

        used = QuizAttempt.objects.filter(quiz=quiz, user=request.user).count()
        if used >= quiz.max_attempts:
            return Response({"detail": "Maximum attempt limit reached for this quiz."}, status=status.HTTP_400_BAD_REQUEST)

        submitted_answers = request.data.get("answers", {})
        time_taken = int(request.data.get("time_taken_seconds") or 0)

        total_marks = 0
        earned_marks = 0
        review_items = []

        for q in quiz.questions.all():
            total_marks += q.marks
            chosen_opt_id = submitted_answers.get(str(q.id)) or submitted_answers.get(q.id)
            correct_opt = q.options.filter(is_correct=True).first()
            is_correct = bool(correct_opt and chosen_opt_id and int(chosen_opt_id) == correct_opt.id)
            if is_correct:
                earned_marks += q.marks
            review_items.append({
                "question_id": q.id,
                "question_text": q.question_text,
                "selected_option_id": int(chosen_opt_id) if chosen_opt_id else None,
                "correct_option_id": correct_opt.id if correct_opt else None,
                "correct_option_text": correct_opt.option_text if correct_opt else "",
                "is_correct": is_correct,
                "marks": q.marks,
                "explanation": q.explanation,
            })

        percentage = round((earned_marks / total_marks) * 100, 1) if total_marks > 0 else 0.0
        passed = percentage >= quiz.passing_score_pct

        attempt = QuizAttempt.objects.create(
            quiz=quiz,
            user=request.user,
            score=earned_marks,
            total_marks=total_marks,
            percentage=percentage,
            passed=passed,
            answers=submitted_answers,
            time_taken_seconds=time_taken,
        )

        LearningActivity.objects.create(
            user=request.user,
            course=quiz.course,
            activity_type="quiz_attempt",
            duration_seconds=max(time_taken, 60),
        )

        cert, newly_issued = check_and_issue_certificate(request.user, quiz.course)

        return Response({
            "attempt": QuizAttemptSerializer(attempt).data,
            "review": review_items,
            "certificate_issued": newly_issued,
            "certificate_id": cert.certificate_id if cert else None,
        }, status=status.HTTP_201_CREATED)


class LearnerAssignmentSubmitView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, assignment_id):
        assignment = get_object_or_404(Assignment, id=assignment_id)
        text = (request.data.get("submission_text") or "").strip()
        if not text:
            return Response({"detail": "Submission text is required."}, status=status.HTTP_400_BAD_REQUEST)

        sub, _ = AssignmentSubmission.objects.update_or_create(
            assignment=assignment,
            user=request.user,
            defaults={
                "submission_text": text,
                "attachment_url": request.data.get("attachment_url", ""),
                "status": "submitted",
            },
        )
        LearningActivity.objects.create(
            user=request.user,
            course=assignment.course,
            activity_type="assignment_submit",
            duration_seconds=180,
        )
        return Response(AssignmentSubmissionSerializer(sub).data, status=status.HTTP_201_CREATED)


# ------------------ SUPER ADMIN ASSESSMENT MANAGEMENT ------------------

class AdminQuizViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = QuizSerializer
    queryset = Quiz.objects.select_related("course").all()
    filterset_fields = ["course", "quiz_type", "is_published"]
    search_fields = ["title", "course__title"]

    def perform_create(self, serializer):
        qz = serializer.save()
        record_audit_log(self.request.user, "QUIZ_CREATED", "Quiz", qz.id, qz.title, request=self.request)


class AdminQuestionViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = AdminQuestionSerializer
    queryset = Question.objects.select_related("quiz").prefetch_related("options").all()
    filterset_fields = ["quiz", "question_type"]
    search_fields = ["question_text", "quiz__title"]


class AdminAssignmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = AssignmentSerializer
    queryset = Assignment.objects.select_related("course").all()
    filterset_fields = ["course"]
    search_fields = ["title", "course__title"]


class AdminAssignmentSubmissionViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = AssignmentSubmissionSerializer
    queryset = AssignmentSubmission.objects.select_related("assignment", "assignment__course", "user").all()
    filterset_fields = ["status", "assignment"]
    search_fields = ["assignment__title", "user__email", "user__first_name", "user__last_name"]

    @action(detail=True, methods=["post"])
    def grade(self, request, pk=None):
        sub = self.get_object()
        score = request.data.get("score")
        feedback = request.data.get("feedback", "")
        new_status = request.data.get("status", "graded")
        if score is None:
            return Response({"detail": "Score is required."}, status=status.HTTP_400_BAD_REQUEST)
        sub.score = float(score)
        sub.feedback = feedback
        sub.status = new_status if new_status in ("graded", "needs_revision") else "graded"
        sub.graded_at = timezone.now()
        sub.save()

        create_notification(
            sub.user,
            "Assignment Graded",
            f"Your submission for '{sub.assignment.title}' received {sub.score}/{sub.assignment.max_marks}.",
            category="course",
            link="/learner/assessments",
        )
        record_audit_log(
            request.user,
            "ASSIGNMENT_GRADED",
            "AssignmentSubmission",
            sub.id,
            f"{sub.assignment.title} ({sub.user.email})",
            request=request,
        )
        check_and_issue_certificate(sub.user, sub.assignment.course)
        return Response(AssignmentSubmissionSerializer(sub).data)
