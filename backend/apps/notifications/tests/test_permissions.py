from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.notifications.models import Notification

User = get_user_model()


class NotificationsPermissionTests(APITestCase):
    """Authorization and isolation tests for Notifications."""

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
        self.notif = Notification.objects.create(
            recipient=self.u1,
            actor=self.u2,
            notification_type=Notification.TYPE_FOLLOW,
            category=Notification.CATEGORY_FOLLOWS,
            text='started following you.',
        )
        self.u2_token = generate_jwt_tokens_for_user(self.u2)['access']

    def test_unauthenticated_access_rejected(self):
        self.assertEqual(
            self.client.get(reverse('notifications-list')).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_user_cannot_modify_or_delete_other_users_notification(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.u2_token}')
        self.assertEqual(
            self.client.post(
                reverse('notifications-mark-read', kwargs={'notification_id': self.notif.id})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(
                reverse('notifications-delete', kwargs={'notification_id': self.notif.id})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
