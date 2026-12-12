from django.urls import path

from apps.accounts.views import (
    ChangePasswordView,
    CurrentUserView,
    CustomTokenRefreshView,
    DeactivateAccountView,
    ForgotPasswordView,
    LoginOTPRequestView,
    LoginOTPVerifyView,
    LoginView,
    LogoutView,
    ReactivateAccountView,
    RegisterView,
    ResendVerificationView,
    ResetPasswordView,
    VerifyEmailOTPConfirmView,
    VerifyEmailOTPRequestView,
    VerifyEmailView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth-register'),
    path('login/', LoginView.as_view(), name='auth-login'),
    path('logout/', LogoutView.as_view(), name='auth-logout'),
    path('token/refresh/', CustomTokenRefreshView.as_view(), name='auth-token-refresh'),
    path('me/', CurrentUserView.as_view(), name='auth-me'),
    path('verify-email/', VerifyEmailView.as_view(), name='auth-verify-email'),
    path('resend-verification/', ResendVerificationView.as_view(), name='auth-resend-verification'),
    path('otp/login/request/', LoginOTPRequestView.as_view(), name='auth-otp-login-request'),
    path('otp/login/verify/', LoginOTPVerifyView.as_view(), name='auth-otp-login-verify'),
    path('otp/verify-email/request/', VerifyEmailOTPRequestView.as_view(), name='auth-otp-verify-email-request'),
    path('otp/verify-email/confirm/', VerifyEmailOTPConfirmView.as_view(), name='auth-otp-verify-email-confirm'),
    path('forgot-password/', ForgotPasswordView.as_view(), name='auth-forgot-password'),
    path('reset-password/', ResetPasswordView.as_view(), name='auth-reset-password'),
    path('change-password/', ChangePasswordView.as_view(), name='auth-change-password'),
    path('deactivate/', DeactivateAccountView.as_view(), name='auth-deactivate'),
    path('reactivate/', ReactivateAccountView.as_view(), name='auth-reactivate'),
]
