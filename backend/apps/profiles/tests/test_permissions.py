from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIRequestFactory, APITestCase

from apps.profiles.permissions import IsProfileOwner

User = get_user_model()


class ProfilesPermissionTests(APITestCase):
    """Tests for profile endpoint authentication and ownership permissions."""

    def setUp(self):
        self.owner = User.objects.create_user(
            email='owner@vibecircle.app',
            username='profileowner',
            display_name='Profile Owner',
            password='StrongPassword123!',
        )
        self.other = User.objects.create_user(
            email='intruder@vibecircle.app',
            username='otherperson',
            display_name='Other Person',
            password='StrongPassword123!',
        )
        self.factory = APIRequestFactory()

    def test_unauthenticated_profile_mutations_rejected(self):
        endpoints = [
            ('get', reverse('profile-me')),
            ('patch', reverse('profile-me')),
            ('post', reverse('profile-me-avatar')),
            ('delete', reverse('profile-me-avatar')),
            ('post', reverse('profile-me-cover')),
            ('delete', reverse('profile-me-cover')),
        ]
        for method, url in endpoints:
            resp = getattr(self.client, method)(url, {}, format='json')
            self.assertEqual(
                resp.status_code,
                status.HTTP_401_UNAUTHORIZED,
                f'Expected 401 for unauthenticated {method.upper()} {url}',
            )

    def test_is_profile_owner_object_permission(self):
        perm = IsProfileOwner()
        request = self.factory.patch('/')
        request.user = self.owner
        self.assertTrue(perm.has_object_permission(request, None, self.owner.profile))
        self.assertFalse(perm.has_object_permission(request, None, self.other.profile))
