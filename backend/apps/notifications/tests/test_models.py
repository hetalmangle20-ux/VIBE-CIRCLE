from django.contrib.auth import get_user_model
from django.test import TestCase

from apps.notifications.models import Notification, NotificationPreference
from apps.notifications.services import create_notification

User = get_user_model()


class NotificationModelTests(TestCase):
    """Database & service guard tests for Notifications on MySQL."""

    def setUp(self):
        self.u1 = User.objects.create_user(
            email='u1@vibecircle.app',
            username='u1',
            display_name='User 1',
            password='StrongPassword123!',
        )
        self.u2 = User.objects.create_user(
            email='u2@vibecircle.app',
            username='u2',
            display_name='User 2',
            password='StrongPassword123!',
        )

    def test_no_self_notification_and_deduplication(self):
        self.assertIsNone(
            create_notification(
                recipient=self.u1,
                actor=self.u1,
                notification_type=Notification.TYPE_POST_LIKE,
                target_type='post',
                target_id=self.u1.id,
                text='Self like',
            )
        )

        n1 = create_notification(
            recipient=self.u1,
            actor=self.u2,
            notification_type=Notification.TYPE_POST_LIKE,
            target_type='post',
            target_id=self.u1.id,
            text='liked your post.',
        )
        n2 = create_notification(
            recipient=self.u1,
            actor=self.u2,
            notification_type=Notification.TYPE_POST_LIKE,
            target_type='post',
            target_id=self.u1.id,
            text='liked your post.',
        )
        self.assertEqual(n1.id, n2.id)
        self.assertEqual(Notification.objects.filter(recipient=self.u1).count(), 1)

    def test_preferences_default_created(self):
        prefs = NotificationPreference.objects.create(user=self.u1)
        self.assertTrue(prefs.likes)
        self.assertFalse(prefs.email_digest)
