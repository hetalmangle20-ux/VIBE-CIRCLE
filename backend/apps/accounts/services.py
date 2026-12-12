import hmac
import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework import exceptions
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import EmailOTP, EmailVerificationToken, PasswordResetToken, User
from apps.accounts.selectors import (
    get_latest_active_email_otp,
    get_user_by_email,
    get_valid_email_verification_token,
    get_valid_password_reset_token,
    hash_token,
)

logger = logging.getLogger('vibe_circle')

EMAIL_VERIFICATION_EXPIRY_HOURS = 24
PASSWORD_RESET_EXPIRY_MINUTES = 30


def generate_jwt_tokens_for_user(user: User) -> dict[str, str]:
    """Generate a JWT access and refresh token pair for the given user."""
    refresh = RefreshToken.for_user(user)
    return {
        'access': str(refresh.access_token),
        'refresh': str(refresh),
    }


@transaction.atomic
def register_user(
    *,
    email: str,
    username: str,
    display_name: str,
    password: str,
) -> tuple[User, dict[str, str]]:
    """Create a new user account, issue verification email, and return JWT tokens."""
    validate_password(password)

    user = User.objects.create_user(
        email=email,
        username=username,
        display_name=display_name.strip(),
        password=password,
    )
    issue_email_verification(user)
    tokens = generate_jwt_tokens_for_user(user)
    logger.info('Registered new user id=%s username=%s', user.id, user.username)
    return user, tokens


def authenticate_user(*, email: str, password: str) -> tuple[User, dict[str, str]]:
    """Authenticate a user by email and password, returning user and JWT tokens."""
    user = get_user_by_email(email)
    if user is None or not user.check_password(password):
        raise exceptions.AuthenticationFailed('Invalid email or password.')

    if not user.is_active:
        raise exceptions.AuthenticationFailed(
            'This account has been deactivated. Reactivate it to sign in.'
        )

    from apps.moderation.enforcement import assert_user_not_suspended_or_banned
    assert_user_not_suspended_or_banned(user)

    user.last_login = timezone.now()
    user.save(update_fields=['last_login', 'updated_at'])
    tokens = generate_jwt_tokens_for_user(user)
    return user, tokens


def logout_user(*, refresh_token: str) -> None:
    """Blacklist the supplied JWT refresh token."""
    try:
        token = RefreshToken(refresh_token)
        token.blacklist()
    except TokenError as exc:
        raise exceptions.ValidationError({'refresh': ['Invalid or expired refresh token.']}) from exc


@transaction.atomic
def issue_email_verification(user: User) -> str:
    """Invalidate prior unused verification tokens/OTPs and send a verification email with both OTP and link."""
    now = timezone.now()
    EmailVerificationToken.objects.filter(user=user, is_used=False).update(
        is_used=True,
        used_at=now,
    )
    EmailOTP.objects.filter(
        user=user,
        purpose=EmailOTP.PURPOSE_EMAIL_VERIFY,
        is_used=False,
    ).update(is_used=True, used_at=now)

    raw_token = secrets.token_urlsafe(32)
    EmailVerificationToken.objects.create(
        user=user,
        token_hash=hash_token(raw_token),
        expires_at=now + timedelta(hours=EMAIL_VERIFICATION_EXPIRY_HOURS),
    )

    otp_code = _generate_numeric_otp(6)
    expiry_minutes = _otp_expiry_minutes()
    EmailOTP.objects.create(
        user=user,
        purpose=EmailOTP.PURPOSE_EMAIL_VERIFY,
        otp_hash=_otp_digest(user.id, EmailOTP.PURPOSE_EMAIL_VERIFY, otp_code),
        expires_at=now + timedelta(minutes=expiry_minutes),
        max_attempts=_otp_max_attempts(),
    )

    frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
    verify_link = f'{frontend_url}/verify-email?token={raw_token}'
    send_mail(
        subject='Verify your Vibe Circle email',
        message=(
            f'Hi {user.display_name},\n\n'
            f'Your Vibe Circle verification OTP is: {otp_code}\n'
            f'(This OTP expires in {expiry_minutes} minutes.)\n\n'
            f'Or verify your email address by opening:\n{verify_link}\n\n'
            f'This link expires in {EMAIL_VERIFICATION_EXPIRY_HOURS} hours.'
        ),
        from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@vibecircle.app'),
        recipient_list=[user.email],
        fail_silently=True,
    )
    return raw_token


@transaction.atomic
def verify_email_token(*, raw_token: str) -> User:
    """Verify a user's email address using a one-time verification token."""
    token_obj = get_valid_email_verification_token(raw_token)
    if token_obj is None:
        raise exceptions.ValidationError({'token': ['Verification token is invalid or has expired.']})

    now = timezone.now()
    token_obj.is_used = True
    token_obj.used_at = now
    token_obj.save(update_fields=['is_used', 'used_at', 'updated_at'])

    user = token_obj.user
    if not user.is_email_verified:
        user.is_email_verified = True
        user.email_verified_at = now
        user.save(update_fields=['is_email_verified', 'email_verified_at', 'updated_at'])

    return user


@transaction.atomic
def request_password_reset(*, email: str) -> str | None:
    """Create a password reset token and send email if the account exists and is active."""
    user = get_user_by_email(email)
    if user is None or not user.is_active:
        return None

    PasswordResetToken.objects.filter(user=user, is_used=False).update(
        is_used=True,
        used_at=timezone.now(),
    )

    raw_token = secrets.token_urlsafe(32)
    PasswordResetToken.objects.create(
        user=user,
        token_hash=hash_token(raw_token),
        expires_at=timezone.now() + timedelta(minutes=PASSWORD_RESET_EXPIRY_MINUTES),
    )

    frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
    reset_link = f'{frontend_url}/reset-password?token={raw_token}'
    send_mail(
        subject='Reset your Vibe Circle password',
        message=(
            f'Hi {user.display_name},\n\n'
            f'Reset your password by opening:\n{reset_link}\n\n'
            f'This link expires in {PASSWORD_RESET_EXPIRY_MINUTES} minutes.'
        ),
        from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@vibecircle.app'),
        recipient_list=[user.email],
        fail_silently=True,
    )
    return raw_token


@transaction.atomic
def reset_password_with_token(*, raw_token: str, new_password: str) -> User:
    """Reset a user's password using a valid one-time reset token."""
    token_obj = get_valid_password_reset_token(raw_token)
    if token_obj is None:
        raise exceptions.ValidationError({'token': ['Password reset token is invalid or has expired.']})

    user = token_obj.user
    validate_password(new_password, user=user)

    user.set_password(new_password)
    user.save(update_fields=['password', 'updated_at'])

    token_obj.is_used = True
    token_obj.used_at = timezone.now()
    token_obj.save(update_fields=['is_used', 'used_at', 'updated_at'])
    return user


def change_user_password(*, user: User, current_password: str, new_password: str) -> None:
    """Verify current_password and update the authenticated user's password."""
    if not user.check_password(current_password):
        raise exceptions.ValidationError({'current_password': ['Current password is incorrect.']})

    validate_password(new_password, user=user)
    user.set_password(new_password)
    user.save(update_fields=['password', 'updated_at'])


@transaction.atomic
def deactivate_user_account(*, user: User, refresh_token: str | None = None) -> User:
    """Deactivate the authenticated user's account and optionally blacklist their refresh token."""
    user.is_active = False
    user.deactivated_at = timezone.now()
    user.save(update_fields=['is_active', 'deactivated_at', 'updated_at'])

    if refresh_token:
        try:
            RefreshToken(refresh_token).blacklist()
        except TokenError:
            pass

    logger.info('Deactivated user account id=%s', user.id)
    return user


@transaction.atomic
def reactivate_user_account(*, email: str, password: str) -> tuple[User, dict[str, str]]:
    """Reactivate a deactivated user account after verifying credentials."""
    user = get_user_by_email(email)
    if user is None or not user.check_password(password):
        raise exceptions.AuthenticationFailed('Invalid email or password.')

    if not user.is_active:
        user.is_active = True
        user.deactivated_at = None
    user.last_login = timezone.now()
    user.save(update_fields=['is_active', 'deactivated_at', 'last_login', 'updated_at'])

    tokens = generate_jwt_tokens_for_user(user)
    logger.info('Reactivated user account id=%s', user.id)
    return user, tokens


def _otp_expiry_minutes() -> int:
    return int(getattr(settings, 'OTP_EXPIRY_MINUTES', 10))


def _otp_max_attempts() -> int:
    return int(getattr(settings, 'OTP_MAX_ATTEMPTS', 5))


def _otp_digest(user_id, purpose: str, code: str) -> str:
    return hash_token(f'{purpose}:{user_id}:{code.strip()}')


def _generate_numeric_otp(length: int = 6) -> str:
    return f'{secrets.randbelow(10 ** length):0{length}d}'


@transaction.atomic
def _issue_email_otp(*, user: User, purpose: str, subject: str, action_label: str) -> str:
    """Invalidate prior unused OTPs for (user, purpose) and send a fresh 6-digit email OTP."""
    now = timezone.now()
    EmailOTP.objects.filter(user=user, purpose=purpose, is_used=False).update(
        is_used=True,
        used_at=now,
    )

    code = _generate_numeric_otp(6)
    expiry_minutes = _otp_expiry_minutes()
    EmailOTP.objects.create(
        user=user,
        purpose=purpose,
        otp_hash=_otp_digest(user.id, purpose, code),
        expires_at=now + timedelta(minutes=expiry_minutes),
        max_attempts=_otp_max_attempts(),
    )

    send_mail(
        subject=subject,
        message=(
            f'Hi {user.display_name},\n\n'
            f'Use this one-time code to {action_label}: {code}\n\n'
            f'This code expires in {expiry_minutes} minutes.'
        ),
        from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@vibecircle.app'),
        recipient_list=[user.email],
        fail_silently=True,
    )
    logger.info('Issued %s OTP for user id=%s', purpose, user.id)
    return code


def _verify_email_otp(*, user: User | None, purpose: str, code: str) -> EmailOTP:
    """Validate a 6-digit email OTP, tracking failed attempts outside a rollback transaction."""
    if user is None:
        raise exceptions.ValidationError({'otp': ['OTP is invalid or has expired.']})

    otp_obj = get_latest_active_email_otp(user, purpose)
    if otp_obj is None or otp_obj.attempts >= otp_obj.max_attempts:
        raise exceptions.ValidationError({'otp': ['OTP is invalid or has expired.']})

    expected_hash = _otp_digest(user.id, purpose, code)
    if not hmac.compare_digest(otp_obj.otp_hash, expected_hash):
        otp_obj.attempts += 1
        update_fields = ['attempts', 'updated_at']
        if otp_obj.attempts >= otp_obj.max_attempts:
            otp_obj.is_used = True
            otp_obj.used_at = timezone.now()
            update_fields.extend(['is_used', 'used_at'])
        otp_obj.save(update_fields=update_fields)
        raise exceptions.ValidationError({'otp': ['Invalid OTP code.']})

    otp_obj.is_used = True
    otp_obj.used_at = timezone.now()
    otp_obj.save(update_fields=['is_used', 'used_at', 'updated_at'])
    return otp_obj


def request_login_otp(*, email: str) -> str | None:
    """Issue a 6-digit login OTP if an active account exists for the email."""
    user = get_user_by_email(email)
    if user is None or not user.is_active:
        return None

    return _issue_email_otp(
        user=user,
        purpose=EmailOTP.PURPOSE_LOGIN,
        subject='Your Vibe Circle login OTP',
        action_label='sign in to your Vibe Circle account',
    )


def verify_login_otp(*, email: str, otp: str) -> tuple[User, dict[str, str]]:
    """Verify a 6-digit login OTP and return the authenticated user and JWT tokens."""
    user = get_user_by_email(email)
    _verify_email_otp(user=user, purpose=EmailOTP.PURPOSE_LOGIN, code=otp)

    if not user.is_active:
        raise exceptions.AuthenticationFailed(
            'This account has been deactivated. Reactivate it to sign in.'
        )

    from apps.moderation.enforcement import assert_user_not_suspended_or_banned
    assert_user_not_suspended_or_banned(user)

    now = timezone.now()
    update_fields = ['last_login', 'updated_at']
    user.last_login = now
    if not user.is_email_verified:
        user.is_email_verified = True
        user.email_verified_at = now
        update_fields.extend(['is_email_verified', 'email_verified_at'])
    user.save(update_fields=update_fields)

    tokens = generate_jwt_tokens_for_user(user)
    return user, tokens


def request_email_verification_otp(*, email: str) -> str | None:
    """Issue a 6-digit email verification OTP if an unverified active account exists."""
    user = get_user_by_email(email)
    if user is None or not user.is_active or user.is_email_verified:
        return None

    return _issue_email_otp(
        user=user,
        purpose=EmailOTP.PURPOSE_EMAIL_VERIFY,
        subject='Verify your Vibe Circle email (OTP)',
        action_label='verify your Vibe Circle email address',
    )


def verify_email_otp(*, email: str, otp: str) -> User:
    """Verify a user's email address using a 6-digit email OTP."""
    user = get_user_by_email(email)
    _verify_email_otp(user=user, purpose=EmailOTP.PURPOSE_EMAIL_VERIFY, code=otp)

    if not user.is_email_verified:
        user.is_email_verified = True
        user.email_verified_at = timezone.now()
        user.save(update_fields=['is_email_verified', 'email_verified_at', 'updated_at'])

    return user
