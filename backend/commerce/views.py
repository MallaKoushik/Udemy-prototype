import csv
import uuid
from datetime import timedelta
from decimal import Decimal
from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status, views, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from assessments.models import QuizAttempt
from commerce.models import (
    Cart,
    CartItem,
    Certificate,
    Coupon,
    Order,
    OrderItem,
    Payment,
    RefundRequest,
)
from commerce.serializers import (
    CartItemSerializer,
    CertificateSerializer,
    CouponSerializer,
    OrderSerializer,
    PaymentSerializer,
    RefundRequestSerializer,
)
from core.models import AuditLog, PlatformSettings, SupportTicket
from core.permissions import IsSuperAdmin
from core.utils import create_notification, record_audit_log
from courses.models import Category, Course, Enrollment, LearningActivity, WishlistItem
from courses.serializers import LearningActivitySerializer
from services.payment_gateway import get_payment_gateway
from services.pdf_generator import generate_certificate_pdf, generate_receipt_pdf
from users.models import User


def _calculate_cart_totals(courses, coupon: Coupon | None):
    subtotal = sum((Decimal(c.price) for c in courses), Decimal("0.00"))
    original_total = sum((Decimal(c.original_price) for c in courses), Decimal("0.00"))
    discount = Decimal("0.00")
    coupon_error = None

    if coupon:
        now = timezone.now()
        if not coupon.is_active:
            coupon_error = "Coupon is inactive."
        elif coupon.valid_from and coupon.valid_from > now:
            coupon_error = "Coupon is not active yet."
        elif coupon.valid_until and coupon.valid_until < now:
            coupon_error = "Coupon has expired."
        elif coupon.used_count >= coupon.max_uses:
            coupon_error = "Coupon usage limit reached."
        elif subtotal < coupon.min_order_amount:
            coupon_error = f"Minimum order amount of ${coupon.min_order_amount} required."
        else:
            applicable_ids = set(coupon.applicable_courses.values_list("id", flat=True))
            eligible_subtotal = (
                sum((Decimal(c.price) for c in courses if c.id in applicable_ids), Decimal("0.00"))
                if applicable_ids
                else subtotal
            )
            if applicable_ids and eligible_subtotal == 0:
                coupon_error = "Coupon does not apply to courses in your cart."
            elif coupon.discount_type == "percentage":
                discount = (eligible_subtotal * Decimal(coupon.discount_value) / Decimal("100")).quantize(
                    Decimal("0.01")
                )
            else:
                discount = min(eligible_subtotal, Decimal(coupon.discount_value)).quantize(Decimal("0.01"))

    total = max(Decimal("0.00"), subtotal - discount).quantize(Decimal("0.01"))
    return {
        "original_total": original_total,
        "subtotal": subtotal.quantize(Decimal("0.01")),
        "discount_amount": discount,
        "total_amount": total,
        "coupon_error": coupon_error,
    }


def _cart_response(user):
    cart, _ = Cart.objects.get_or_create(user=user)
    items = cart.items.select_related("course", "course__category").all()
    courses = [i.course for i in items]
    totals = _calculate_cart_totals(courses, cart.coupon)
    if totals["coupon_error"] and cart.coupon:
        cart.coupon = None
        cart.save(update_fields=["coupon"])
        totals = _calculate_cart_totals(courses, None)

    return {
        "items": CartItemSerializer(items, many=True).data,
        "item_count": len(items),
        "coupon": CouponSerializer(cart.coupon).data if cart.coupon else None,
        "original_total": str(totals["original_total"]),
        "subtotal": str(totals["subtotal"]),
        "discount_amount": str(totals["discount_amount"]),
        "total_amount": str(totals["total_amount"]),
    }


class CartView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(_cart_response(request.user))


class CartAddView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        course = get_object_or_404(Course, id=request.data.get("course_id"), status="published")
        if Enrollment.objects.filter(user=request.user, course=course, status__in=["active", "completed"]).exists():
            return Response({"detail": "You are already enrolled in this course."}, status=status.HTTP_400_BAD_REQUEST)
        cart, _ = Cart.objects.get_or_create(user=request.user)
        CartItem.objects.get_or_create(cart=cart, course=course)
        return Response(_cart_response(request.user), status=status.HTTP_201_CREATED)


class CartRemoveView(views.APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, course_id):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        CartItem.objects.filter(cart=cart, course_id=course_id).delete()
        return Response(_cart_response(request.user))


class CartMoveToWishlistView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, course_id):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        course = get_object_or_404(Course, id=course_id)
        CartItem.objects.filter(cart=cart, course=course).delete()
        WishlistItem.objects.get_or_create(user=request.user, course=course)
        return Response(_cart_response(request.user))


class CartApplyCouponView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        code = (request.data.get("code") or "").strip().upper()
        if not code:
            return Response({"detail": "Please enter a coupon code."}, status=status.HTTP_400_BAD_REQUEST)
        coupon = Coupon.objects.filter(code=code).first()
        if not coupon:
            return Response({"detail": f"Coupon '{code}' not found."}, status=status.HTTP_404_NOT_FOUND)

        cart, _ = Cart.objects.get_or_create(user=request.user)
        courses = [i.course for i in cart.items.select_related("course")]
        if not courses and request.data.get("course_id"):
            course = Course.objects.filter(id=request.data.get("course_id")).first()
            if course:
                courses = [course]

        totals = _calculate_cart_totals(courses, coupon)
        if totals["coupon_error"]:
            return Response({"detail": totals["coupon_error"]}, status=status.HTTP_400_BAD_REQUEST)

        cart.coupon = coupon
        cart.save(update_fields=["coupon"])
        payload = _cart_response(request.user)
        payload["preview_totals"] = {
            "subtotal": str(totals["subtotal"]),
            "discount_amount": str(totals["discount_amount"]),
            "total_amount": str(totals["total_amount"]),
            "coupon": CouponSerializer(coupon).data,
        }
        return Response(payload)


class CartRemoveCouponView(views.APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        cart, _ = Cart.objects.get_or_create(user=request.user)
        cart.coupon = None
        cart.save(update_fields=["coupon"])
        return Response(_cart_response(request.user))


class CheckoutView(views.APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request):
        buy_now_course_id = request.data.get("buy_now_course_id")
        payment_method = request.data.get("payment_method", "card")
        scenario = request.data.get("scenario", "success")
        coupon_code = (request.data.get("coupon_code") or "").strip().upper()
        billing_name = (request.data.get("billing_name") or request.user.full_name).strip()
        billing_email = (request.data.get("billing_email") or request.user.email).strip()
        billing_country = (request.data.get("billing_country") or "United States").strip()
        billing_organization = (request.data.get("billing_organization") or request.user.organization or "").strip()

        cart, _ = Cart.objects.get_or_create(user=request.user)
        if buy_now_course_id:
            course = get_object_or_404(Course, id=buy_now_course_id, status="published")
            courses = [course]
            coupon = Coupon.objects.filter(code=coupon_code).first() if coupon_code else cart.coupon
        else:
            courses = [i.course for i in cart.items.select_related("course")]
            coupon = Coupon.objects.filter(code=coupon_code).first() if coupon_code else cart.coupon

        if not courses:
            return Response({"detail": "Your cart is empty."}, status=status.HTTP_400_BAD_REQUEST)

        # Filter out already enrolled courses
        already = set(
            Enrollment.objects.filter(
                user=request.user, course__in=courses, status__in=["active", "completed"]
            ).values_list("course_id", flat=True)
        )
        courses = [c for c in courses if c.id not in already]
        if not courses:
            return Response({"detail": "You are already enrolled in all selected courses."}, status=status.HTTP_400_BAD_REQUEST)

        totals = _calculate_cart_totals(courses, coupon)
        if totals["coupon_error"]:
            coupon = None
            totals = _calculate_cart_totals(courses, None)

        order_num = f"ORD-{timezone.now().year}-{uuid.uuid4().hex[:6].upper()}"
        order = Order.objects.create(
            order_number=order_num,
            user=request.user,
            coupon=coupon,
            subtotal=totals["subtotal"],
            discount_amount=totals["discount_amount"],
            total_amount=totals["total_amount"],
            status="pending",
            billing_name=billing_name,
            billing_email=billing_email,
            billing_country=billing_country,
            billing_organization=billing_organization,
        )

        for c in courses:
            OrderItem.objects.create(
                order=order,
                course=c,
                course_title=c.title,
                price_paid=c.price,
                original_price=c.original_price,
            )

        effective_method = "free_enrollment" if totals["total_amount"] == Decimal("0.00") else payment_method
        gateway = get_payment_gateway()
        result = gateway.process_payment(
            amount=totals["total_amount"],
            payment_method=effective_method,
            order_number=order_num,
            scenario=scenario if totals["total_amount"] > 0 else "success",
            extra={"billing_email": billing_email},
        )

        Payment.objects.create(
            order=order,
            gateway=result.gateway,
            payment_method=effective_method,
            transaction_ref=result.transaction_ref,
            amount=totals["total_amount"],
            status=result.status,
            is_simulated=result.is_simulated,
            metadata=result.metadata,
        )

        if result.success:
            order.status = "completed"
            order.save(update_fields=["status"])
            if coupon:
                coupon.used_count += 1
                coupon.save(update_fields=["used_count"])

            for c in courses:
                enr, created = Enrollment.objects.get_or_create(
                    user=request.user, course=c, defaults={"status": "active"}
                )
                if not created and enr.status == "revoked":
                    enr.status = "active"
                    enr.save(update_fields=["status"])
                if created:
                    c.enrollment_count += 1
                    c.save(update_fields=["enrollment_count"])
                WishlistItem.objects.filter(user=request.user, course=c).delete()

            if not buy_now_course_id:
                cart.items.all().delete()
                cart.coupon = None
                cart.save(update_fields=["coupon"])

            create_notification(
                request.user,
                f"Order {order_num} Confirmed",
                f"Simulated payment {result.transaction_ref} succeeded. You now have access to {len(courses)} course(s).",
                category="order",
                link="/learner/my-learning",
            )
        elif result.status == "failed":
            order.status = "failed"
            order.save(update_fields=["status"])

        return Response({
            "success": result.success,
            "payment_status": result.status,
            "message": result.message,
            "transaction_ref": result.transaction_ref,
            "order": OrderSerializer(order).data,
        }, status=status.HTTP_201_CREATED)


class LearnerOrdersView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = (
            Order.objects.filter(user=request.user)
            .prefetch_related("items", "items__course", "payments", "refund_requests")
            .select_related("coupon")
        )
        return Response(OrderSerializer(orders, many=True).data)


class OrderReceiptPDFView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, order_id):
        qs = Order.objects.prefetch_related("items", "payments")
        if request.user.role == "SUPER_ADMIN":
            order = get_object_or_404(qs, id=order_id)
        else:
            order = get_object_or_404(qs, id=order_id, user=request.user)

        settings_obj = PlatformSettings.get_solo()
        latest_payment = order.payments.first()
        pdf_bytes = generate_receipt_pdf(
            company_name=settings_obj.company_name,
            primary_color_hex=settings_obj.primary_color,
            order_number=order.order_number,
            transaction_ref=latest_payment.transaction_ref if latest_payment else "N/A",
            buyer_name=order.billing_name,
            buyer_email=order.billing_email,
            order_date_str=order.created_at.strftime("%b %d, %Y"),
            payment_method=latest_payment.get_payment_method_display() if latest_payment else "Simulated",
            status=order.status,
            items=[{"course_title": i.course_title, "price_paid": str(i.price_paid)} for i in order.items.all()],
            subtotal=str(order.subtotal),
            discount=str(order.discount_amount),
            total=str(order.total_amount),
        )
        resp = HttpResponse(pdf_bytes, content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="receipt-{order.order_number}.pdf"'
        return resp


class LearnerRefundRequestView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        reqs = RefundRequest.objects.filter(user=request.user).select_related("order")
        return Response(RefundRequestSerializer(reqs, many=True).data)

    def post(self, request):
        order_id = request.data.get("order_id")
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            return Response({"detail": "Please provide a reason for the refund request."}, status=status.HTTP_400_BAD_REQUEST)

        order = get_object_or_404(Order, id=order_id, user=request.user)
        if order.status != "completed":
            return Response({"detail": "Only completed orders are eligible for a refund."}, status=status.HTTP_400_BAD_REQUEST)
        if RefundRequest.objects.filter(order=order, status="pending").exists():
            return Response({"detail": "A refund request for this order is already pending."}, status=status.HTTP_400_BAD_REQUEST)

        refund_req = RefundRequest.objects.create(
            order=order,
            user=request.user,
            reason=reason,
            amount=order.total_amount,
            status="pending",
        )
        for admin_u in User.objects.filter(role=User.ROLE_SUPER_ADMIN, is_active=True):
            create_notification(
                admin_u,
                f"Refund Requested ({order.order_number})",
                f"{request.user.full_name} requested a refund of ${order.total_amount}.",
                category="refund",
                link="/admin/refunds",
            )
        return Response(RefundRequestSerializer(refund_req).data, status=status.HTTP_201_CREATED)


class LearnerCertificatesView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        certs = Certificate.objects.filter(user=request.user).select_related("course")
        return Response(CertificateSerializer(certs, many=True).data)


class CertificatePDFView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request, cert_id):
        cert = get_object_or_404(Certificate, certificate_id=cert_id)
        settings_obj = PlatformSettings.get_solo()
        pdf_bytes = generate_certificate_pdf(
            company_name=settings_obj.company_name,
            primary_color_hex=settings_obj.primary_color,
            learner_name=cert.learner_name,
            course_title=cert.course_title,
            certificate_id=cert.certificate_id,
            issued_date_str=cert.issued_at.strftime("%B %d, %Y"),
            is_revoked=cert.is_revoked,
        )
        resp = HttpResponse(pdf_bytes, content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="{cert.certificate_id}.pdf"'
        return resp


class VerifyCertificateView(views.APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        cert_id = (request.query_params.get("id") or "").strip()
        if not cert_id:
            return Response({"detail": "Certificate ID is required."}, status=status.HTTP_400_BAD_REQUEST)
        cert = Certificate.objects.filter(certificate_id__iexact=cert_id).select_related("course", "user").first()
        if not cert:
            return Response({"valid": False, "detail": "No certificate found matching this ID."}, status=status.HTTP_404_NOT_FOUND)
        return Response({
            "valid": not cert.is_revoked,
            "certificate": CertificateSerializer(cert).data,
        })


# ------------------ SUPER ADMIN COMMERCE, ANALYTICS & REPORTS ------------------

class AdminCouponViewSet(viewsets.ModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = CouponSerializer
    queryset = Coupon.objects.prefetch_related("applicable_courses").all()
    pagination_class = None

    def perform_create(self, serializer):
        coupon = serializer.save()
        record_audit_log(self.request.user, "COUPON_CREATED", "Coupon", coupon.id, coupon.code, request=self.request)

    def perform_update(self, serializer):
        coupon = serializer.save()
        record_audit_log(self.request.user, "COUPON_UPDATED", "Coupon", coupon.id, coupon.code, request=self.request)


class AdminOrderViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = OrderSerializer
    queryset = Order.objects.prefetch_related("items", "payments").select_related("coupon", "user").all()
    filterset_fields = ["status"]
    search_fields = ["order_number", "billing_name", "billing_email"]


class AdminPaymentViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = PaymentSerializer
    queryset = Payment.objects.select_related("order").all()
    filterset_fields = ["status", "payment_method"]
    search_fields = ["transaction_ref", "order__order_number", "order__billing_email"]


class AdminRefundViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = RefundRequestSerializer
    queryset = RefundRequest.objects.select_related("order", "user", "reviewed_by").all()
    filterset_fields = ["status"]
    search_fields = ["order__order_number", "user__email", "reason"]

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def decision(self, request, pk=None):
        refund_req = self.get_object()
        decision = request.data.get("decision")  # "approve" | "reject"
        notes = request.data.get("admin_notes", "")

        if refund_req.status != "pending":
            return Response({"detail": "This refund request has already been processed."}, status=status.HTTP_400_BAD_REQUEST)
        if decision not in ("approve", "reject"):
            return Response({"detail": "Decision must be 'approve' or 'reject'."}, status=status.HTTP_400_BAD_REQUEST)

        refund_req.admin_notes = notes
        refund_req.reviewed_by = request.user
        refund_req.reviewed_at = timezone.now()

        if decision == "approve":
            payment = refund_req.order.payments.filter(status="success").first()
            tx_ref = payment.transaction_ref if payment else "SIM-TXN-UNKNOWN"
            gw_resp = get_payment_gateway().process_refund(tx_ref, refund_req.amount)

            refund_req.status = "approved"
            refund_req.refund_ref = gw_resp["refund_ref"]
            refund_req.save()

            refund_req.order.status = "refunded"
            refund_req.order.save(update_fields=["status"])
            if payment:
                payment.status = "refunded"
                payment.save(update_fields=["status"])

            settings_obj = PlatformSettings.get_solo()
            if settings_obj.revoke_access_on_refund:
                course_ids = list(refund_req.order.items.values_list("course_id", flat=True))
                Enrollment.objects.filter(user=refund_req.user, course_id__in=course_ids).update(status="revoked")

            create_notification(
                refund_req.user,
                f"Refund Approved ({refund_req.order.order_number})",
                f"Your simulated refund of ${refund_req.amount} (Ref: {gw_resp['refund_ref']}) has been approved.",
                category="refund",
                link="/learner/purchases",
            )
            record_audit_log(
                request.user,
                "REFUND_APPROVED",
                "RefundRequest",
                refund_req.id,
                f"{refund_req.order.order_number} (${refund_req.amount})",
                request=request,
            )
        else:
            refund_req.status = "rejected"
            refund_req.save()
            create_notification(
                refund_req.user,
                f"Refund Request Declined ({refund_req.order.order_number})",
                f"Your refund request was reviewed and declined. {notes}".strip(),
                category="refund",
                link="/learner/purchases",
            )
            record_audit_log(
                request.user,
                "REFUND_REJECTED",
                "RefundRequest",
                refund_req.id,
                refund_req.order.order_number,
                request=request,
            )

        return Response(RefundRequestSerializer(refund_req).data)


class AdminCertificateViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsSuperAdmin]
    serializer_class = CertificateSerializer
    queryset = Certificate.objects.select_related("user", "course").all()
    filterset_fields = ["is_revoked", "course"]
    search_fields = ["certificate_id", "learner_name", "course_title", "user__email"]

    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        cert = self.get_object()
        cert.is_revoked = not cert.is_revoked
        cert.revoked_reason = request.data.get("reason", "Revoked by administrator") if cert.is_revoked else ""
        cert.save(update_fields=["is_revoked", "revoked_reason"])
        record_audit_log(
            request.user,
            "CERTIFICATE_REVOKED" if cert.is_revoked else "CERTIFICATE_RESTORED",
            "Certificate",
            cert.id,
            cert.certificate_id,
            request=request,
        )
        return Response(CertificateSerializer(cert).data)

    @action(detail=False, methods=["post"])
    def issue(self, request):
        user = get_object_or_404(User, id=request.data.get("user_id"))
        course = get_object_or_404(Course, id=request.data.get("course_id"))
        existing = Certificate.objects.filter(user=user, course=course).first()
        if existing:
            return Response(CertificateSerializer(existing).data)
        cert_id = f"CERT-VL-{timezone.now().year}-{uuid.uuid4().hex[:8].upper()}"
        cert = Certificate.objects.create(
            certificate_id=cert_id,
            user=user,
            course=course,
            learner_name=user.full_name,
            course_title=course.title,
        )
        create_notification(
            user,
            "Certificate Issued",
            f"An administrator issued your certificate for '{course.title}' ({cert_id}).",
            category="certificate",
            link="/learner/certificates",
        )
        record_audit_log(request.user, "CERTIFICATE_ISSUED", "Certificate", cert.id, cert_id, request=request)
        return Response(CertificateSerializer(cert).data, status=status.HTTP_201_CREATED)


class AdminAttendanceView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        activities = LearningActivity.objects.select_related("user", "course", "lesson")[:100]
        total_secs = LearningActivity.objects.aggregate(total=Sum("duration_seconds"))["total"] or 0
        active_learners = LearningActivity.objects.values("user_id").distinct().count()
        completed_lessons = LearningActivity.objects.filter(activity_type="lesson_complete").count()

        daily_trend = (
            LearningActivity.objects.annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(sessions=Count("id"), minutes=Sum("duration_seconds") / 60)
            .order_by("day")
        )

        return Response({
            "summary": {
                "total_sessions": LearningActivity.objects.count(),
                "total_watch_hours": round(total_secs / 3600, 1),
                "active_learners": active_learners,
                "completed_lessons": completed_lessons,
            },
            "daily_trend": [
                {"date": d["day"].isoformat() if d["day"] else "", "sessions": d["sessions"], "minutes": round(d["minutes"] or 0, 1)}
                for d in daily_trend
            ],
            "recent_activities": LearningActivitySerializer(activities, many=True).data,
        })


class AdminDashboardView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        range_param = request.query_params.get("range", "30d")
        now = timezone.now()
        days_map = {"7d": 7, "30d": 30, "90d": 90}
        since = now - timedelta(days=days_map[range_param]) if range_param in days_map else None

        orders_qs = Order.objects.filter(status="completed")
        enrollments_qs = Enrollment.objects.exclude(status="revoked")
        activity_qs = LearningActivity.objects.all()
        if since:
            orders_qs = orders_qs.filter(created_at__gte=since)
            enrollments_qs = enrollments_qs.filter(enrolled_at__gte=since)
            activity_qs = activity_qs.filter(created_at__gte=since)

        total_learners = User.objects.filter(role=User.ROLE_LEARNER).count()
        total_courses = Course.objects.count()
        published_courses = Course.objects.filter(status="published").count()
        draft_courses = Course.objects.filter(status="draft").count()
        total_enrollments = Enrollment.objects.exclude(status="revoked").count()
        completed_enrollments = Enrollment.objects.filter(status="completed").count()
        completion_rate = round((completed_enrollments / total_enrollments) * 100, 1) if total_enrollments else 0.0
        total_orders = Order.objects.count()
        demo_revenue = Order.objects.filter(status="completed").aggregate(total=Sum("total_amount"))["total"] or Decimal("0.00")
        certificates_issued = Certificate.objects.filter(is_revoked=False).count()
        pending_refunds = RefundRequest.objects.filter(status="pending").count()
        open_tickets = SupportTicket.objects.filter(status__in=["open", "in_progress"]).count()

        # Revenue & enrollment chart series by day
        rev_by_day = (
            orders_qs.annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(revenue=Sum("total_amount"), orders=Count("id"))
            .order_by("day")
        )
        enr_by_day = (
            enrollments_qs.annotate(day=TruncDate("enrolled_at"))
            .values("day")
            .annotate(enrollments=Count("id"))
            .order_by("day")
        )
        eng_by_day = (
            activity_qs.annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(minutes=Sum("duration_seconds") / 60, events=Count("id"))
            .order_by("day")
        )

        # Course popularity top 6
        top_courses = Course.objects.filter(status="published").order_by("-enrollment_count")[:6]
        course_popularity = [
            {"name": c.title[:26] + ("..." if len(c.title) > 26 else ""), "enrollments": c.enrollment_count, "rating": float(c.rating_avg)}
            for c in top_courses
        ]

        # Category distribution
        cats = Category.objects.filter(parent__isnull=True).annotate(
            course_count=Count("courses", filter=Q(courses__status="published"))
        ).order_by("-course_count")[:8]
        category_distribution = [{"name": cat.name, "value": cat.course_count} for cat in cats if cat.course_count > 0]

        recent_orders = Order.objects.select_related("user").prefetch_related("items", "payments")[:6]
        recent_learners = User.objects.filter(role=User.ROLE_LEARNER).order_by("-created_at")[:6]
        recent_audit = AuditLog.objects.select_related("user")[:8]

        return Response({
            "kpis": {
                "total_learners": total_learners,
                "total_courses": total_courses,
                "published_courses": published_courses,
                "draft_courses": draft_courses,
                "total_enrollments": total_enrollments,
                "total_orders": total_orders,
                "demo_revenue": float(demo_revenue),
                "completion_rate": completion_rate,
                "certificates_issued": certificates_issued,
                "pending_refunds": pending_refunds,
                "open_tickets": open_tickets,
            },
            "charts": {
                "revenue_trend": [
                    {"date": r["day"].strftime("%b %d") if r["day"] else "", "revenue": float(r["revenue"] or 0), "orders": r["orders"]}
                    for r in rev_by_day
                ],
                "enrollment_growth": [
                    {"date": e["day"].strftime("%b %d") if e["day"] else "", "enrollments": e["enrollments"]}
                    for e in enr_by_day
                ],
                "course_popularity": course_popularity,
                "category_distribution": category_distribution,
                "learning_engagement": [
                    {"date": a["day"].strftime("%b %d") if a["day"] else "", "minutes": round(a["minutes"] or 0, 1), "events": a["events"]}
                    for a in eng_by_day
                ],
            },
            "recent_transactions": OrderSerializer(recent_orders, many=True).data,
            "recent_learners": [
                {
                    "id": u.id,
                    "full_name": u.full_name,
                    "email": u.email,
                    "organization": u.organization,
                    "created_at": u.created_at,
                }
                for u in recent_learners
            ],
            "recent_activities": [
                {
                    "id": a.id,
                    "action": a.action,
                    "entity_type": a.entity_type,
                    "entity_label": a.entity_label,
                    "user_email": a.user.email if a.user else "System",
                    "created_at": a.created_at,
                }
                for a in recent_audit
            ],
        })


class AdminReportsView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def _build_report(self, report_type, course_id=None, date_from=None, date_to=None):
        if report_type in ("revenue", "sales"):
            qs = Order.objects.filter(status="completed").select_related("user", "coupon")
            if date_from:
                qs = qs.filter(created_at__date__gte=date_from)
            if date_to:
                qs = qs.filter(created_at__date__lte=date_to)
            rows = [
                {
                    "Order Number": o.order_number,
                    "Learner": o.billing_name,
                    "Email": o.billing_email,
                    "Coupon": o.coupon.code if o.coupon else "-",
                    "Subtotal": float(o.subtotal),
                    "Discount": float(o.discount_amount),
                    "Total": float(o.total_amount),
                    "Date": o.created_at.strftime("%Y-%m-%d"),
                }
                for o in qs
            ]
            summary = {
                "total_revenue": float(qs.aggregate(s=Sum("total_amount"))["s"] or 0),
                "total_orders": qs.count(),
                "total_discount": float(qs.aggregate(d=Sum("discount_amount"))["d"] or 0),
            }
            return rows, summary

        if report_type == "learners":
            qs = User.objects.filter(role=User.ROLE_LEARNER)
            rows = [
                {
                    "ID": u.id,
                    "Name": u.full_name,
                    "Email": u.email,
                    "Organization": u.organization or "-",
                    "Enrollments": u.enrollments.count(),
                    "Active": "Yes" if u.is_active else "No",
                    "Joined": u.created_at.strftime("%Y-%m-%d"),
                }
                for u in qs
            ]
            return rows, {"total_learners": qs.count(), "active_learners": qs.filter(is_active=True).count()}

        if report_type in ("enrollments", "progress"):
            qs = Enrollment.objects.select_related("user", "course")
            if course_id:
                qs = qs.filter(course_id=course_id)
            rows = [
                {
                    "Learner": e.user.full_name,
                    "Email": e.user.email,
                    "Course": e.course.title,
                    "Status": e.status,
                    "Progress %": e.progress_pct,
                    "Enrolled": e.enrolled_at.strftime("%Y-%m-%d"),
                }
                for e in qs
            ]
            avg_prog = round(qs.aggregate(a=Avg("progress_pct"))["a"] or 0, 1)
            return rows, {"total_enrollments": qs.count(), "avg_progress_pct": avg_prog}

        if report_type == "courses":
            qs = Course.objects.select_related("category").all()
            rows = [
                {
                    "Title": c.title,
                    "Category": c.category.name if c.category else "-",
                    "Status": c.status,
                    "Price": float(c.price),
                    "Enrollments": c.enrollment_count,
                    "Rating": float(c.rating_avg),
                    "Reviews": c.review_count,
                }
                for c in qs
            ]
            return rows, {"total_courses": qs.count(), "published": qs.filter(status="published").count()}

        if report_type == "assessments":
            qs = QuizAttempt.objects.select_related("user", "quiz", "quiz__course")
            if course_id:
                qs = qs.filter(quiz__course_id=course_id)
            rows = [
                {
                    "Learner": a.user.full_name,
                    "Quiz": a.quiz.title,
                    "Course": a.quiz.course.title,
                    "Score %": a.percentage,
                    "Passed": "Yes" if a.passed else "No",
                    "Submitted": a.submitted_at.strftime("%Y-%m-%d"),
                }
                for a in qs
            ]
            return rows, {"total_attempts": qs.count(), "pass_rate_pct": round((qs.filter(passed=True).count() / qs.count() * 100) if qs.count() else 0, 1)}

        if report_type == "certificates":
            qs = Certificate.objects.select_related("user", "course")
            if course_id:
                qs = qs.filter(course_id=course_id)
            rows = [
                {
                    "Certificate ID": c.certificate_id,
                    "Learner": c.learner_name,
                    "Course": c.course_title,
                    "Status": "Revoked" if c.is_revoked else "Valid",
                    "Issued": c.issued_at.strftime("%Y-%m-%d"),
                }
                for c in qs
            ]
            return rows, {"total_certificates": qs.count(), "valid": qs.filter(is_revoked=False).count()}

        if report_type == "coupons":
            qs = Coupon.objects.all()
            rows = [
                {
                    "Code": cp.code,
                    "Type": cp.discount_type,
                    "Value": float(cp.discount_value),
                    "Used": cp.used_count,
                    "Max Uses": cp.max_uses,
                    "Active": "Yes" if cp.is_active else "No",
                }
                for cp in qs
            ]
            return rows, {"total_coupons": qs.count(), "active": qs.filter(is_active=True).count()}

        if report_type == "refunds":
            qs = RefundRequest.objects.select_related("order", "user")
            rows = [
                {
                    "Order": r.order.order_number,
                    "Learner": r.user.full_name,
                    "Amount": float(r.amount),
                    "Status": r.status,
                    "Reason": r.reason[:80],
                    "Requested": r.created_at.strftime("%Y-%m-%d"),
                }
                for r in qs
            ]
            return rows, {"total_refunds": qs.count(), "approved": qs.filter(status="approved").count()}

        return [], {}

    def get(self, request, report_type):
        course_id = request.query_params.get("course_id")
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        export_fmt = request.query_params.get("export")

        rows, summary = self._build_report(report_type, course_id, date_from, date_to)
        if export_fmt == "csv":
            resp = HttpResponse(content_type="text/csv")
            resp["Content-Disposition"] = f'attachment; filename="{report_type}_report.csv"'
            writer = csv.writer(resp)
            if rows:
                headers = list(rows[0].keys())
                writer.writerow(headers)
                for row in rows:
                    writer.writerow([row[h] for h in headers])
            else:
                writer.writerow(["No records found"])
            return resp

        return Response({"report_type": report_type, "summary": summary, "rows": rows})
