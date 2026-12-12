import hashlib
from django.utils import timezone

from apps.accounts.models import EmailOTP, EmailVerificationToken, PasswordResetToken, User


def hash_token(raw_token: str) -> str:
    """Return the SHA-256 hex digest of a raw verification or reset token."""
    return hashlib.sha256(raw_token.encode('utf-8')).hexdigest()


def get_user_by_email(email: str) -> User | None:
    """Return a user matching the normalized email address, or None."""
    return User.objects.filter(email__iexact=email.strip()).first()


def get_user_by_username(username: str) -> User | None:
    """Return a user matching the normalized username, or None."""
    return User.objects.filter(username__iexact=username.strip()).first()


def get_valid_email_verification_token(raw_token: str) -> EmailVerificationToken | None:
    """Return an unused, unexpired EmailVerificationToken matching raw_token."""
    token_hash = hash_token(raw_token)
    return (
        EmailVerificationToken.objects.select_related('user')
        .filter(token_hash=token_hash, is_used=False, expires_at__gt=timezone.now())
        .first()
    )


def get_valid_password_reset_token(raw_token: str) -> PasswordResetToken | None:
    """Return an unused, unexpired PasswordResetToken matching raw_token."""
    token_hash = hash_token(raw_token)
    return (
        PasswordResetToken.objects.select_related('user')
        .filter(token_hash=token_hash, is_used=False, expires_at__gt=timezone.now())
        .first()
    )


def get_latest_active_email_otp(user: User, purpose: str) -> EmailOTP | None:
    """Return the latest unused, unexpired EmailOTP for the given user and purpose."""
    return (
        EmailOTP.objects.select_related('user')
        .filter(
            user=user,
            purpose=purpose,
            is_used=False,
            expires_at__gt=timezone.now(),
        )
        .order_by('-created_at')
        .first()
    )
