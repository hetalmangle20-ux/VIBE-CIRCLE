from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.selectors import get_user_by_email
from apps.accounts.serializers import (
    ChangePasswordSerializer,
    DeactivateAccountSerializer,
    EmailOTPRequestSerializer,
    EmailOTPVerifySerializer,
    ForgotPasswordSerializer,
    LoginSerializer,
    LogoutSerializer,
    ReactivateAccountSerializer,
    RegisterSerializer,
    ResendVerificationSerializer,
    ResetPasswordSerializer,
    UpdateMeSerializer,
    UserSummarySerializer,
    VerifyEmailSerializer,
)
from apps.accounts.services import (
    authenticate_user,
    change_user_password,
    deactivate_user_account,
    generate_jwt_tokens_for_user,
    issue_email_verification,
    logout_user,
    reactivate_user_account,
    register_user,
    request_email_verification_otp,
    request_login_otp,
    request_password_reset,
    reset_password_with_token,
    verify_email_otp,
    verify_email_token,
    verify_login_otp,
)
from apps.core.responses import success_response


class RegisterView(APIView):
    """Register a new Vibe Circle user account."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_register'

    @extend_schema(request=RegisterSerializer, responses={201: UserSummarySerializer}, tags=['Auth'])
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, tokens = register_user(**serializer.validated_data)
        return success_response(
            data={'user': UserSummarySerializer(user).data, 'tokens': tokens},
            message='Account created successfully. Please verify your email.',
            status_code=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """Authenticate user with email and password and issue JWT tokens."""

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_login'

    @extend_schema(request=LoginSerializer, responses={200: UserSummarySerializer}, tags=['Auth'])
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, tokens = authenticate_user(**serializer.validated_data)
        return success_response(
            data={'user': UserSummarySerializer(user).data, 'tokens': tokens},
            message='Signed in successfully.',
        )


class LogoutView(APIView):
    """Blacklist the provided JWT refresh token to log out."""

    permission_classes = [IsAuthenticated]

    @extend_schema(request=LogoutSerializer, tags=['Auth'])
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        logout_user(refresh_token=serializer.validated_data['refresh'])
        return success_response(message='Signed out successfully.')


class CustomTokenRefreshView(TokenRefreshView):
    """Rotate JWT refresh token and wrap response in standardized envelope."""

    permission_classes = [AllowAny]

    @extend_schema(request=TokenRefreshSerializer, tags=['Auth'])
    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0]) from exc
        return success_response(
            data=serializer.validated_data,
            message='Token refreshed successfully.',
        )


class CurrentUserView(APIView):
    """Retrieve or update the currently authenticated user's basic profile."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UserSummarySerializer}, tags=['Auth'])
    def get(self, request):
        return success_response(
            data=UserSummarySerializer(request.user).data,
            message='Current user retrieved successfully.',
        )

    @extend_schema(request=UpdateMeSerializer, responses={200: UserSummarySerializer}, tags=['Auth'])
    def patch(self, request):
        serializer = UpdateMeSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return success_response(
            data=UserSummarySerializer(request.user).data,
            message='Account details updated successfully.',
        )


class VerifyEmailView(APIView):
    """Verify a user's email address using a one-time token."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=VerifyEmailSerializer, responses={200: UserSummarySerializer}, tags=['Auth'])
    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = verify_email_token(raw_token=serializer.validated_data['token'])
        return success_response(
            data=UserSummarySerializer(user).data,
            message='Email verified successfully.',
        )


class ResendVerificationView(APIView):
    """Resend an email verification link."""

    permission_classes = [AllowAny]

    @extend_schema(request=ResendVerificationSerializer, tags=['Auth'])
    def post(self, request):
        serializer = ResendVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        target_user = None
        if request.user and request.user.is_authenticated:
            target_user = request.user
        elif serializer.validated_data.get('email'):
            target_user = get_user_by_email(serializer.validated_data['email'])

        if target_user and target_user.is_active and not target_user.is_email_verified:
            issue_email_verification(target_user)

        return success_response(
            message='If an unverified account exists, a verification email has been sent.',
        )


class ForgotPasswordView(APIView):
    """Request a password reset link for a registered email address."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_password_reset'

    @extend_schema(request=ForgotPasswordSerializer, tags=['Auth'])
    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request_password_reset(email=serializer.validated_data['email'])
        return success_response(
            message='If an account exists with that email, a password reset link has been sent.',
        )


class ResetPasswordView(APIView):
    """Reset password using a valid password reset token."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=ResetPasswordSerializer, tags=['Auth'])
    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reset_password_with_token(
            raw_token=serializer.validated_data['token'],
            new_password=serializer.validated_data['new_password'],
        )
        return success_response(message='Password reset successfully.')


class ChangePasswordView(APIView):
    """Change the authenticated user's password."""

    permission_classes = [IsAuthenticated]

    @extend_schema(request=ChangePasswordSerializer, tags=['Auth'])
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        change_user_password(
            user=request.user,
            current_password=serializer.validated_data['current_password'],
            new_password=serializer.validated_data['new_password'],
        )
        return success_response(message='Password updated successfully.')


class DeactivateAccountView(APIView):
    """Deactivate the authenticated user's account."""

    permission_classes = [IsAuthenticated]

    @extend_schema(request=DeactivateAccountSerializer, tags=['Auth'])
    def post(self, request):
        serializer = DeactivateAccountSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        deactivate_user_account(
            user=request.user,
            refresh_token=serializer.validated_data.get('refresh') or None,
        )
        return success_response(message='Account deactivated successfully.')


class ReactivateAccountView(APIView):
    """Reactivate a previously deactivated account using valid credentials."""

    permission_classes = [AllowAny]

    @extend_schema(request=ReactivateAccountSerializer, responses={200: UserSummarySerializer}, tags=['Auth'])
    def post(self, request):
        serializer = ReactivateAccountSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, tokens = reactivate_user_account(**serializer.validated_data)
        return success_response(
            data={'user': UserSummarySerializer(user).data, 'tokens': tokens},
            message='Account reactivated successfully.',
        )


class LoginOTPRequestView(APIView):
    """Request a 6-digit one-time login code sent to the user's email."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_otp_request'

    @extend_schema(request=EmailOTPRequestSerializer, tags=['Auth'])
    def post(self, request):
        serializer = EmailOTPRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request_login_otp(email=serializer.validated_data['email'])
        return success_response(
            message='If an active account exists with that email, a login OTP has been sent.',
        )


class LoginOTPVerifyView(APIView):
    """Verify a 6-digit email login OTP and issue JWT tokens."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_otp_verify'

    @extend_schema(request=EmailOTPVerifySerializer, responses={200: UserSummarySerializer}, tags=['Auth'])
    def post(self, request):
        serializer = EmailOTPVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, tokens = verify_login_otp(**serializer.validated_data)
        return success_response(
            data={'user': UserSummarySerializer(user).data, 'tokens': tokens},
            message='Signed in successfully.',
        )


class VerifyEmailOTPRequestView(APIView):
    """Request a 6-digit email verification OTP for an unverified account."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_otp_request'

    @extend_schema(request=EmailOTPRequestSerializer, tags=['Auth'])
    def post(self, request):
        serializer = EmailOTPRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request_email_verification_otp(email=serializer.validated_data['email'])
        return success_response(
            message='If an unverified account exists with that email, a verification OTP has been sent.',
        )


class VerifyEmailOTPConfirmView(APIView):
    """Confirm a user's email address using a 6-digit email verification OTP."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'auth_otp_verify'

    @extend_schema(request=EmailOTPVerifySerializer, responses={200: UserSummarySerializer}, tags=['Auth'])
    def post(self, request):
        serializer = EmailOTPVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = verify_email_otp(**serializer.validated_data)
        tokens = generate_jwt_tokens_for_user(user)
        return success_response(
            data={'user': UserSummarySerializer(user).data, 'tokens': tokens},
            message='Email verified successfully.',
        )
