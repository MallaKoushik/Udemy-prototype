from django.urls import include, path
from rest_framework.routers import DefaultRouter
from users.views import (
    AdminLearnerViewSet,
    AvatarUploadView,
    ChangePasswordView,
    DemoLoginView,
    ForgotPasswordView,
    LoginView,
    MeView,
    RegisterView,
    ResetPasswordView,
    VerifyEmailView,
)

router = DefaultRouter()
router.register("admin/learners", AdminLearnerViewSet, basename="admin-learners")

urlpatterns = [
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/demo-login/", DemoLoginView.as_view(), name="auth-demo-login"),
    path("auth/verify-email/", VerifyEmailView.as_view(), name="auth-verify-email"),
    path("auth/forgot-password/", ForgotPasswordView.as_view(), name="auth-forgot-password"),
    path("auth/reset-password/", ResetPasswordView.as_view(), name="auth-reset-password"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    path("auth/me/avatar/", AvatarUploadView.as_view(), name="auth-me-avatar"),
    path("auth/change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("", include(router.urls)),
]
