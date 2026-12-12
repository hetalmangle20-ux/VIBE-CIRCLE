from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.core.validators import RegexValidator
from django.db import models

from apps.accounts.managers import UserManager
from apps.core.models import BaseModel

username_validator = RegexValidator(
    regex=r'^[a-zA-Z0-9._]{3,24}$',
    message='Username must be 3–24 characters and contain only letters, numbers, dots, or underscores.',
)


class User(AbstractBaseUser, PermissionsMixin, BaseModel):
    """Custom Vibe Circle user model using email as the primary login identifier."""

    email = models.EmailField(max_length=255, unique=True, db_index=True)
    username = models.CharField(
        max_length=30,
        unique=True,
        db_index=True,
        validators=[username_validator],
    )
    display_name = models.CharField(max_length=80)
    bio = models.TextField(blank=True, default='')
    avatar_url = models.URLField(max_length=500, blank=True, default='')

    is_email_verified = models.BooleanField(default=False, db_index=True)
    email_verified_at = models.DateTimeField(null=True, blank=True)

    is_active = models.BooleanField(default=True, db_index=True)
    deactivated_at = models.DateTimeField(null=True, blank=True)
    is_staff = models.BooleanField(default=False)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'display_name']

    class Meta:
        db_table = 'accounts_user'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['email', 'is_active'], name='idx_user_email_active'),
            models.Index(fields=['username', 'is_active'], name='idx_user_username_active'),
        ]

    def __str__(self) -> str:
        return f'{self.username} ({self.email})'


class EmailVerificationToken(BaseModel):
    """Stores hashed one-time email verification tokens."""

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='email_verification_tokens',
    )
    token_hash = models.CharField(max_length=64, unique=True, db_index=True)
    expires_at = models.DateTimeField(db_index=True)
    is_used = models.BooleanField(default=False, db_index=True)
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'accounts_email_verification'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_used'], name='idx_email_verif_user_used'),
        ]

    def __str__(self) -> str:
        return f'EmailVerification({self.user_id}, used={self.is_used})'


class PasswordResetToken(BaseModel):
    """Stores hashed one-time password reset tokens."""

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='password_reset_tokens',
    )
    token_hash = models.CharField(max_length=64, unique=True, db_index=True)
    expires_at = models.DateTimeField(db_index=True)
    is_used = models.BooleanField(default=False, db_index=True)
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'accounts_password_reset'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_used'], name='idx_pwd_reset_user_used'),
        ]

    def __str__(self) -> str:
        return f'PasswordReset({self.user_id}, used={self.is_used})'


class EmailOTP(BaseModel):
    """Stores hashed one-time 6-digit email OTPs for login and email verification."""

    PURPOSE_LOGIN = 'login'
    PURPOSE_EMAIL_VERIFY = 'email_verify'
    PURPOSE_CHOICES = (
        (PURPOSE_LOGIN, 'Login'),
        (PURPOSE_EMAIL_VERIFY, 'Email Verification'),
    )

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='email_otps',
    )
    purpose = models.CharField(max_length=24, choices=PURPOSE_CHOICES, db_index=True)
    otp_hash = models.CharField(max_length=64, db_index=True)
    expires_at = models.DateTimeField(db_index=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    max_attempts = models.PositiveSmallIntegerField(default=5)
    is_used = models.BooleanField(default=False, db_index=True)
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'accounts_email_otp'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'purpose', 'is_used'], name='idx_email_otp_user_purpose'),
        ]

    def __str__(self) -> str:
        return f'EmailOTP({self.user_id}, purpose={self.purpose}, used={self.is_used})'
