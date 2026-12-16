from rest_framework import serializers
from assessments.models import (
    Assignment,
    AssignmentSubmission,
    Question,
    QuestionOption,
    Quiz,
    QuizAttempt,
)


class PublicQuestionOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuestionOption
        fields = ["id", "option_text"]


class AdminQuestionOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuestionOption
        fields = ["id", "option_text", "is_correct"]


class PublicQuestionSerializer(serializers.ModelSerializer):
    options = PublicQuestionOptionSerializer(many=True, read_only=True)

    class Meta:
        model = Question
        fields = ["id", "question_text", "question_type", "marks", "order", "options"]


class AdminQuestionSerializer(serializers.ModelSerializer):
    options = AdminQuestionOptionSerializer(many=True)

    class Meta:
        model = Question
        fields = ["id", "quiz", "question_text", "question_type", "marks", "explanation", "order", "options"]

    def create(self, validated_data):
        options_data = validated_data.pop("options", [])
        question = Question.objects.create(**validated_data)
        for opt in options_data:
            QuestionOption.objects.create(question=question, **opt)
        return question

    def update(self, instance, validated_data):
        options_data = validated_data.pop("options", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()
        if options_data is not None:
            instance.options.all().delete()
            for opt in options_data:
                QuestionOption.objects.create(question=instance, **opt)
        return instance


class QuizSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)
    question_count = serializers.SerializerMethodField()

    class Meta:
        model = Quiz
        fields = [
            "id",
            "course",
            "course_title",
            "title",
            "description",
            "quiz_type",
            "time_limit_minutes",
            "passing_score_pct",
            "max_attempts",
            "is_published",
            "question_count",
            "created_at",
        ]

    def get_question_count(self, obj):
        return obj.questions.count()


class QuizDetailLearnerSerializer(QuizSerializer):
    questions = PublicQuestionSerializer(many=True, read_only=True)

    class Meta(QuizSerializer.Meta):
        fields = QuizSerializer.Meta.fields + ["questions"]


class QuizAttemptSerializer(serializers.ModelSerializer):
    quiz_title = serializers.CharField(source="quiz.title", read_only=True)
    course_title = serializers.CharField(source="quiz.course.title", read_only=True)
    course_slug = serializers.CharField(source="quiz.course.slug", read_only=True)

    class Meta:
        model = QuizAttempt
        fields = [
            "id",
            "quiz",
            "quiz_title",
            "course_title",
            "course_slug",
            "score",
            "total_marks",
            "percentage",
            "passed",
            "answers",
            "time_taken_seconds",
            "started_at",
            "submitted_at",
        ]


class AssignmentSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)

    class Meta:
        model = Assignment
        fields = ["id", "course", "course_title", "title", "instructions", "max_marks", "passing_marks", "due_days", "created_at"]


class AssignmentSubmissionSerializer(serializers.ModelSerializer):
    assignment_title = serializers.CharField(source="assignment.title", read_only=True)
    course_title = serializers.CharField(source="assignment.course.title", read_only=True)
    max_marks = serializers.IntegerField(source="assignment.max_marks", read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_email = serializers.CharField(source="user.email", read_only=True)

    class Meta:
        model = AssignmentSubmission
        fields = [
            "id",
            "assignment",
            "assignment_title",
            "course_title",
            "max_marks",
            "user",
            "user_name",
            "user_email",
            "submission_text",
            "attachment_url",
            "status",
            "score",
            "feedback",
            "submitted_at",
            "graded_at",
        ]
        read_only_fields = ["id", "user", "status", "score", "feedback", "submitted_at", "graded_at"]
