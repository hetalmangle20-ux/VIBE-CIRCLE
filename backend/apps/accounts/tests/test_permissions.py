from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIRequestFactory, APITestCase

from apps.accounts.models import User
from apps.accounts.permissions import IsAccountOwner, IsEmailVerified


class AccountsPermissionTests(APITestCase):
    """Tests for authentication and custom permission enforcement."""

    def setUp(self):
        self.user = User.objects.create_user(
            email='perm@vibecircle.app',
            username='permuser',
            display_name='Perm User',
            password='StrongPassword123!',
        )
        self.other = User.objects.create_user(
            email='other@vibecircle.app',
            username='otheruser',
            display_name='Other User',
            password='StrongPassword123!',
        )
        self.factory = APIRequestFactory()

    def test_protected_endpoints_require_authentication(self):
        protected_urls = [
            ('get', reverse('auth-me')),
            ('patch', reverse('auth-me')),
            ('post', reverse('auth-logout')),
            ('post', reverse('auth-change-password')),
            ('post', reverse('auth-deactivate')),
        ]
        for method, url in protected_urls:
            response = getattr(self.client, method)(url, {}, format='json')
            self.assertEqual(
                response.status_code,
                status.HTTP_401_UNAUTHORIZED,
                f'Expected 401 for unauthenticated {method.upper()} {url}',
            )

    def test_is_email_verified_permission(self):
        perm = IsEmailVerified()
        request = self.factory.get('/')
        request.user = self.user
        self.assertFalse(perm.has_permission(request, None))

        self.user.is_email_verified = True
        self.user.save(update_fields=['is_email_verified'])
        self.assertTrue(perm.has_permission(request, None))

    def test_is_account_owner_permission(self):
        perm = IsAccountOwner()
        request = self.factory.patch('/')
        request.user = self.user
        self.assertTrue(perm.has_object_permission(request, None, self.user))
        self.assertFalse(perm.has_object_permission(request, None, self.other))
