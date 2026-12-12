from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.search.models import RecentSearch

User = get_user_model()


class SearchPermissionTests(APITestCase):
    """Authorization and isolation tests for RecentSearch."""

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
        self.recent = RecentSearch.objects.create(
            user=self.u1,
            query='private query',
            normalized_query='private query',
        )
        self.u2_token = generate_jwt_tokens_for_user(self.u2)['access']

    def test_recent_searches_require_auth_and_owner_isolation(self):
        self.assertEqual(
            self.client.get(reverse('search-recent')).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.u2_token}')
        self.assertEqual(
            self.client.delete(
                reverse('search-recent-delete', kwargs={'search_id': self.recent.id})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
