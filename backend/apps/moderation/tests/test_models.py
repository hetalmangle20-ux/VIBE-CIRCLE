from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone

from apps.moderation.enforcement import sync_and_get_moderation_state
from apps.moderation.models import ModerationAction, UserModerationState

User = get_user_model()


class ModerationModelTests(TestCase):
    """Database & auto-expiry tests for Moderation models on MySQL."""

    def test_expired_temporary_restriction_lifts_automatically(self):
        user = User.objects.create_user(
            email='modtest@vibecircle.app',
            username='modtest',
            display_name='Mod Test',
            password='StrongPassword123!',
        )
        past = timezone.now() - timedelta(hours=1)
        state = UserModerationState.objects.create(
            user=user,
            status=UserModerationState.STATE_RESTRICTED,
            restricted_until=past,
            can_post=False,
            can_comment=False,
            can_message=False,
            reason='Spam',
        )
        action = ModerationAction.objects.create(
            target_user=user,
            action_type=ModerationAction.ACTION_USER_RESTRICTED,
            reason='Spam',
            expires_at=past,
            is_active=True,
        )

        synced = sync_and_get_moderation_state(user)
        self.assertEqual(synced.status, UserModerationState.STATE_ACTIVE)
        self.assertTrue(synced.can_post)
        self.assertTrue(synced.can_comment)
        self.assertTrue(synced.can_message)
        action.refresh_from_db()
        self.assertFalse(action.is_active)
