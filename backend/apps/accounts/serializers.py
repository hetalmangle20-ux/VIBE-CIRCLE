from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from apps.accounts.models import User, username_validator


class UserSummarySerializer(serializers.ModelSerializer):
    """Serializer for authenticated user details and basic profile fields."""

    class Meta:
        model = User
        fields = [
            'id',
            'email',
            'username',
            'display_name',
            'bio',
            'avatar_url',
            'is_email_verified',
            'is_active',
            'is_staff',
            'is_superuser',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'email',
            'is_email_verified',
            'is_active',
            'is_staff',
            'is_superuser',
            'created_at',
            'updated_at',
        ]


class RegisterSerializer(serializers.Serializer):
    """Validates new user registration payloads matching RegisterPage."""

    display_name = serializers.CharField(max_length=80)
    username = serializers.CharField(max_length=30, validators=[username_validator])
    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})

    def validate_display_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Display name is required.')
        return cleaned

    def validate_username(self, value: str) -> str:
        cleaned = value.strip().lower()
        if User.objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError('This username is already taken.')
        return cleaned

    def validate_email(self, value: str) -> str:
        cleaned = value.strip().lower()
        if User.objects.filter(email__iexact=cleaned).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return cleaned

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value


class LoginSerializer(serializers.Serializer):
    """Validates user login credentials."""

    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(write_only=True, style={'input_type': 'password'})


class LogoutSerializer(serializers.Serializer):
    """Validates logout refresh token payload."""

    refresh = serializers.CharField()


class VerifyEmailSerializer(serializers.Serializer):
    """Validates email verification token submission."""

    token = serializers.CharField()


class ResendVerificationSerializer(serializers.Serializer):
    """Validates resend verification email request."""

    email = serializers.EmailField(max_length=255, required=False)


class ForgotPasswordSerializer(serializers.Serializer):
    """Validates forgot password request."""

    email = serializers.EmailField(max_length=255)


class ResetPasswordSerializer(serializers.Serializer):
    """Validates reset password payload matching ResetPasswordPage."""

    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    confirm_password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})

    def validate(self, attrs):
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': ['Passwords do not match.']})
        validate_password(attrs['new_password'])
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    """Validates authenticated password change matching SettingsPage Security tab."""

    current_password = serializers.CharField(write_only=True, style={'input_type': 'password'})
    new_password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})
    confirm_password = serializers.CharField(write_only=True, min_length=8, style={'input_type': 'password'})

    def validate(self, attrs):
        if attrs['new_password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': ['Passwords do not match.']})
        validate_password(attrs['new_password'])
        return attrs


class UpdateMeSerializer(serializers.ModelSerializer):
    """Validates updates to the authenticated user's basic profile fields."""

    username = serializers.CharField(max_length=30, validators=[username_validator], required=False)

    class Meta:
        model = User
        fields = ['display_name', 'username', 'bio', 'avatar_url']

    def validate_display_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Display name cannot be blank.')
        return cleaned

    def validate_username(self, value: str) -> str:
        cleaned = value.strip().lower()
        user = self.instance
        if User.objects.filter(username__iexact=cleaned).exclude(pk=user.pk).exists():
            raise serializers.ValidationError('This username is already taken.')
        return cleaned


class DeactivateAccountSerializer(serializers.Serializer):
    """Optional refresh token payload when deactivating account."""

    refresh = serializers.CharField(required=False, allow_blank=True)


class ReactivateAccountSerializer(serializers.Serializer):
    """Validates credentials for reactivating a deactivated account."""

    email = serializers.EmailField(max_length=255)
    password = serializers.CharField(write_only=True, style={'input_type': 'password'})


class EmailOTPRequestSerializer(serializers.Serializer):
    """Validates email payload for requesting a 6-digit email OTP."""

    email = serializers.EmailField(max_length=255)


class EmailOTPVerifySerializer(serializers.Serializer):
    """Validates email and 6-digit OTP code submission."""

    email = serializers.EmailField(max_length=255)
    otp = serializers.RegexField(
        regex=r'^\d{6}$',
        max_length=6,
        min_length=6,
        error_messages={'invalid': 'OTP must be a 6-digit numeric code.'},
    )
