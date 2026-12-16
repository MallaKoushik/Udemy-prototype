import pytest
from decimal import Decimal
from django.core.management import call_command
from rest_framework.test import APIClient

from assessments.models import Question, QuestionOption, Quiz
from commerce.models import Certificate, Coupon, Order
from core.models import Notification, SupportTicket
from courses.models import Category, Course, Enrollment


@pytest.fixture
def seeded_db(db):
    call_command("seed_lms")


@pytest.fixture
def api_client():
    return APIClient()


def _auth_client(email, password):
    client = APIClient()
    res = client.post("/api/auth/login/", {"email": email, "password": password}, format="json")
    assert res.status_code == 200, res.content
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
    return client


@pytest.mark.django_db
def test_role_based_access_control(seeded_db):
    learner = _auth_client("learner@vertexlearn.demo", "Learner@1234")
    res = learner.get("/api/admin/dashboard/")
    assert res.status_code == 403


@pytest.mark.django_db
def test_workflow_1_course_creation_and_publish(seeded_db):
    admin = _auth_client("admin@vertexlearn.demo", "Admin@1234")
    cat = Category.objects.filter(parent__isnull=True).first()

    # Create draft course
    res = admin.post(
        "/api/admin/courses/",
        {
            "title": "Enterprise GraphQL APIs",
            "subtitle": "Production GraphQL engineering",
            "category": cat.id,
            "price": "59.99",
            "original_price": "129.99",
            "status": "draft",
        },
        format="json",
    )
    assert res.status_code == 201
    course_id = res.data["id"]
    slug = res.data["slug"]

    # Not visible on public marketplace while draft
    pub = APIClient()
    assert pub.get(f"/api/courses/{slug}/").status_code == 404

    # Add section & lesson
    sec = admin.post("/api/admin/sections/", {"course": course_id, "title": "Module 1", "order": 1}, format="json")
    assert sec.status_code == 201
    lsn = admin.post(
        "/api/admin/lessons/",
        {
            "section": sec.data["id"],
            "title": "Schema Design",
            "lesson_type": "video",
            "video_url": "/media/videos/intro-engineering.webm",
            "duration_minutes": 10,
            "duration_seconds": 12,
            "is_free_preview": True,
            "order": 1,
        },
        format="json",
    )
    assert lsn.status_code == 201

    # Publish
    pub_res = admin.post(f"/api/admin/courses/{course_id}/set_status/", {"status": "published"}, format="json")
    assert pub_res.status_code == 200
    assert pub.get(f"/api/courses/{slug}/").status_code == 200


@pytest.mark.django_db
def test_workflow_2_to_6_purchase_learn_assess_cert_refund(seeded_db):
    # Register new learner
    client = APIClient()
    reg = client.post(
        "/api/auth/register/",
        {"full_name": "UAT Tester", "email": "uat@example.com", "password": "Password@123"},
        format="json",
    )
    assert reg.status_code == 201
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg.data['access']}")

    course = Course.objects.filter(status="published", is_free=False).first()

    # Add to cart & apply coupon WELCOME20
    assert client.post("/api/cart/add/", {"course_id": course.id}, format="json").status_code == 201
    coupon_res = client.post("/api/cart/apply-coupon/", {"code": "WELCOME20"}, format="json")
    assert coupon_res.status_code == 200
    assert Decimal(coupon_res.data["discount_amount"]) > 0

    # Simulated Checkout
    chk = client.post("/api/checkout/", {"payment_method": "upi", "scenario": "success"}, format="json")
    assert chk.status_code == 201
    assert chk.data["success"] is True
    order_id = chk.data["order"]["id"]

    # Receipt PDF downloads cleanly
    receipt_res = client.get(f"/api/learner/orders/{order_id}/receipt/")
    assert receipt_res.status_code == 200
    assert receipt_res["Content-Type"] == "application/pdf"

    # Course Player & Complete all lessons
    player = client.get(f"/api/learner/courses/{course.slug}/player/")
    assert player.status_code == 200
    for sec in player.data["course"]["sections"]:
        for lsn in sec["lessons"]:
            prog = client.post(
                f"/api/learner/lessons/{lsn['id']}/progress/",
                {"last_position_seconds": 10, "watched_delta_seconds": 12, "is_completed": True},
                format="json",
            )
            assert prog.status_code == 200

    # Take graded quiz and pass
    quiz = Quiz.objects.filter(course=course, quiz_type="quiz").prefetch_related("questions__options").first()
    answers = {}
    for q in quiz.questions.all():
        correct = q.options.filter(is_correct=True).first()
        answers[str(q.id)] = correct.id

    q_res = client.post(f"/api/learner/quizzes/{quiz.id}/submit/", {"answers": answers, "time_taken_seconds": 60}, format="json")
    assert q_res.status_code == 201
    assert q_res.data["attempt"]["passed"] is True
    assert q_res.data["certificate_issued"] is True
    cert_id = q_res.data["certificate_id"]

    # Download Certificate PDF & Verify Publicly
    assert client.get(f"/api/certificates/{cert_id}/pdf/").status_code == 200
    ver = APIClient().get(f"/api/public/verify-certificate/?id={cert_id}")
    assert ver.status_code == 200
    assert ver.data["valid"] is True

    # Workflow 6: Request Refund -> Admin Approves -> Revokes Enrollment
    rfd = client.post("/api/learner/refunds/", {"order_id": order_id, "reason": "Duplicate purchase"}, format="json")
    assert rfd.status_code == 201
    rfd_id = rfd.data["id"]

    admin = _auth_client("admin@vertexlearn.demo", "Admin@1234")
    dec = admin.post(f"/api/admin/refunds/{rfd_id}/decision/", {"decision": "approve"}, format="json")
    assert dec.status_code == 200
    assert dec.data["status"] == "approved"
    assert Enrollment.objects.get(user__email="uat@example.com", course=course).status == "revoked"


@pytest.mark.django_db
def test_workflow_7_and_8_support_and_reporting(seeded_db):
    learner = _auth_client("learner@vertexlearn.demo", "Learner@1234")
    tkt = learner.post(
        "/api/support/tickets/",
        {"subject": "Audio check", "category": "General", "priority": "medium", "message": "Help needed"},
        format="json",
    )
    assert tkt.status_code == 201
    tkt_id = tkt.data["id"]

    admin = _auth_client("admin@vertexlearn.demo", "Admin@1234")
    rep = admin.post(f"/api/support/tickets/{tkt_id}/reply/", {"message": "Resolved now."}, format="json")
    assert rep.status_code == 201
    assert admin.patch(f"/api/support/tickets/{tkt_id}/update_status/", {"status": "resolved"}, format="json").status_code == 200

    # Reporting & CSV export
    dash = admin.get("/api/admin/dashboard/?range=30d")
    assert dash.status_code == 200
    assert dash.data["kpis"]["total_courses"] >= 40
    csv_res = admin.get("/api/admin/reports/revenue/?export=csv")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res["Content-Type"]
