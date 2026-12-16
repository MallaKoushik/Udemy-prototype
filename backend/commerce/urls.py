from django.urls import include, path
from rest_framework.routers import DefaultRouter
from commerce.views import (
    AdminAttendanceView,
    AdminCertificateViewSet,
    AdminCouponViewSet,
    AdminDashboardView,
    AdminOrderViewSet,
    AdminPaymentViewSet,
    AdminRefundViewSet,
    AdminReportsView,
    CartAddView,
    CartApplyCouponView,
    CartMoveToWishlistView,
    CartRemoveCouponView,
    CartRemoveView,
    CartView,
    CertificatePDFView,
    CheckoutView,
    LearnerCertificatesView,
    LearnerOrdersView,
    LearnerRefundRequestView,
    OrderReceiptPDFView,
    VerifyCertificateView,
)

router = DefaultRouter()
router.register("admin/coupons", AdminCouponViewSet, basename="admin-coupons")
router.register("admin/orders", AdminOrderViewSet, basename="admin-orders")
router.register("admin/payments", AdminPaymentViewSet, basename="admin-payments")
router.register("admin/refunds", AdminRefundViewSet, basename="admin-refunds")
router.register("admin/certificates", AdminCertificateViewSet, basename="admin-certificates")

urlpatterns = [
    path("cart/", CartView.as_view(), name="cart"),
    path("cart/add/", CartAddView.as_view(), name="cart-add"),
    path("cart/remove/<int:course_id>/", CartRemoveView.as_view(), name="cart-remove"),
    path("cart/move-to-wishlist/<int:course_id>/", CartMoveToWishlistView.as_view(), name="cart-move-wishlist"),
    path("cart/apply-coupon/", CartApplyCouponView.as_view(), name="cart-apply-coupon"),
    path("cart/remove-coupon/", CartRemoveCouponView.as_view(), name="cart-remove-coupon"),
    path("checkout/", CheckoutView.as_view(), name="checkout"),
    path("learner/orders/", LearnerOrdersView.as_view(), name="learner-orders"),
    path("learner/orders/<int:order_id>/receipt/", OrderReceiptPDFView.as_view(), name="order-receipt-pdf"),
    path("learner/refunds/", LearnerRefundRequestView.as_view(), name="learner-refunds"),
    path("learner/certificates/", LearnerCertificatesView.as_view(), name="learner-certificates"),
    path("certificates/<str:cert_id>/pdf/", CertificatePDFView.as_view(), name="certificate-pdf"),
    path("public/verify-certificate/", VerifyCertificateView.as_view(), name="verify-certificate"),
    path("admin/dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("admin/attendance/", AdminAttendanceView.as_view(), name="admin-attendance"),
    path("admin/reports/<str:report_type>/", AdminReportsView.as_view(), name="admin-reports"),
    path("", include(router.urls)),
]
