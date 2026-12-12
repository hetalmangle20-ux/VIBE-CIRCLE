from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.social.models import FollowRequest

User = get_user_model()


class SocialPermissionTests(APITestCase):
    """Authorization tests for Social Connections endpoints."""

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
        self.u3 = User.objects.create_user(
            email='u3@vibecircle.app',
            username='u3',
            display_name='User 3',
            password='StrongPassword123!',
        )
        self.req = FollowRequest.objects.create(requester=self.u1, requested_user=self.u2)
        self.u3_token = generate_jwt_tokens_for_user(self.u3)['access']

    def test_unauthenticated_access_rejected(self):
        self.assertEqual(
            self.client.get(reverse('social-follow-requests')).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            self.client.post(reverse('social-follow', kwargs={'user_id': self.u2.id})).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_third_party_cannot_accept_reject_or_cancel_follow_request(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.u3_token}')
        self.assertEqual(
            self.client.post(
                reverse('social-follow-request-accept', kwargs={'request_id': self.req.id})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                reverse('social-follow-request-reject', kwargs={'request_id': self.req.id})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(
                reverse('social-follow-request-cancel', kwargs={'request_id': self.req.id})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
