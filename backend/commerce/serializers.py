from rest_framework import serializers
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
from courses.serializers import CourseListSerializer


class CouponSerializer(serializers.ModelSerializer):
    applicable_course_ids = serializers.PrimaryKeyRelatedField(
        source="applicable_courses",
        many=True,
        read_only=True,
    )

    class Meta:
        model = Coupon
        fields = [
            "id",
            "code",
            "discount_type",
            "discount_value",
            "min_order_amount",
            "max_uses",
            "used_count",
            "valid_from",
            "valid_until",
            "is_active",
            "applicable_courses",
            "applicable_course_ids",
            "created_at",
        ]


class CartItemSerializer(serializers.ModelSerializer):
    course = CourseListSerializer(read_only=True)

    class Meta:
        model = CartItem
        fields = ["id", "course", "added_at"]


class OrderItemSerializer(serializers.ModelSerializer):
    course_slug = serializers.CharField(source="course.slug", read_only=True, default="")
    course_thumbnail = serializers.CharField(source="course.thumbnail_url", read_only=True, default="")

    class Meta:
        model = OrderItem
        fields = ["id", "course", "course_slug", "course_thumbnail", "course_title", "price_paid", "original_price"]


class PaymentSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    buyer_name = serializers.CharField(source="order.billing_name", read_only=True)
    buyer_email = serializers.CharField(source="order.billing_email", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "order",
            "order_number",
            "buyer_name",
            "buyer_email",
            "gateway",
            "payment_method",
            "transaction_ref",
            "amount",
            "status",
            "is_simulated",
            "metadata",
            "created_at",
        ]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    coupon_code = serializers.CharField(source="coupon.code", read_only=True, default="")
    has_pending_refund = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "user",
            "coupon",
            "coupon_code",
            "subtotal",
            "discount_amount",
            "total_amount",
            "status",
            "billing_name",
            "billing_email",
            "billing_country",
            "billing_organization",
            "items",
            "payments",
            "has_pending_refund",
            "created_at",
        ]

    def get_has_pending_refund(self, obj):
        return obj.refund_requests.filter(status="pending").exists()


class RefundRequestSerializer(serializers.ModelSerializer):
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    user_name = serializers.CharField(source="user.full_name", read_only=True)
    user_email = serializers.CharField(source="user.email", read_only=True)
    reviewed_by_name = serializers.CharField(source="reviewed_by.full_name", read_only=True, default="")

    class Meta:
        model = RefundRequest
        fields = [
            "id",
            "order",
            "order_number",
            "user",
            "user_name",
            "user_email",
            "reason",
            "amount",
            "status",
            "admin_notes",
            "refund_ref",
            "reviewed_by",
            "reviewed_by_name",
            "created_at",
            "reviewed_at",
        ]


class CertificateSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source="user.email", read_only=True)
    course_slug = serializers.CharField(source="course.slug", read_only=True)

    class Meta:
        model = Certificate
        fields = [
            "id",
            "certificate_id",
            "user",
            "user_email",
            "course",
            "course_slug",
            "learner_name",
            "course_title",
            "issued_at",
            "is_revoked",
            "revoked_reason",
        ]
