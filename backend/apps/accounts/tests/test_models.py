from datetime import timedelta
from django.db import IntegrityError
from django.test import TestCase
from django.utils import timezone

from apps.accounts.models import EmailVerificationToken, PasswordResetToken, User
from apps.accounts.selectors import hash_token


class UserModelTests(TestCase):
    """Database-level tests for User, EmailVerificationToken, and PasswordResetToken."""

    def test_create_user_normalizes_email_and_username(self):
        user = User.objects.create_user(
            email='Alex.Rivera@VibeCircle.APP',
            username='Alex.Rivera',
            display_name='Alex Rivera',
            password='StrongPassword123!',
        )
        self.assertEqual(user.email, 'alex.rivera@vibecircle.app')
        self.assertEqual(user.username, 'alex.rivera')
        self.assertTrue(user.check_password('StrongPassword123!'))
        self.assertFalse(user.is_email_verified)
        self.assertTrue(user.is_active)

    def test_duplicate_email_raises_integrity_error(self):
        User.objects.create_user(
            email='dup@vibecircle.app',
            username='userone',
            display_name='User One',
            password='StrongPassword123!',
        )
        with self.assertRaises(IntegrityError):
            User.objects.create(
                email='dup@vibecircle.app',
                username='usertwo',
                display_name='User Two',
            )

    def test_duplicate_username_raises_integrity_error(self):
        User.objects.create_user(
            email='one@vibecircle.app',
            username='sameuser',
            display_name='User One',
            password='StrongPassword123!',
        )
        with self.assertRaises(IntegrityError):
            User.objects.create(
                email='two@vibecircle.app',
                username='sameuser',
                display_name='User Two',
            )

    def test_verification_and_reset_tokens_cascade_on_user_delete(self):
        user = User.objects.create_user(
            email='cascade@vibecircle.app',
            username='cascadeuser',
            display_name='Cascade User',
            password='StrongPassword123!',
        )
        EmailVerificationToken.objects.create(
            user=user,
            token_hash=hash_token('verify-token'),
            expires_at=timezone.now() + timedelta(hours=24),
        )
        PasswordResetToken.objects.create(
            user=user,
            token_hash=hash_token('reset-token'),
            expires_at=timezone.now() + timedelta(minutes=30),
        )
        user.delete()
        self.assertEqual(EmailVerificationToken.objects.count(), 0)
        self.assertEqual(PasswordResetToken.objects.count(), 0)
