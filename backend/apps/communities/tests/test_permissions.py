from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user

User = get_user_model()


class CommunitiesPermissionTests(APITestCase):
    """Role hierarchy and permission enforcement tests for Communities."""

    def setUp(self):
        self.owner = User.objects.create_user(
            email='owner@vibecircle.app',
            username='commowner',
            display_name='Owner',
            password='StrongPassword123!',
        )
        self.admin = User.objects.create_user(
            email='admin@vibecircle.app',
            username='commadmin',
            display_name='Admin',
            password='StrongPassword123!',
        )
        self.member = User.objects.create_user(
            email='member@vibecircle.app',
            username='commmember',
            display_name='Member',
            password='StrongPassword123!',
        )
        self.owner_token = generate_jwt_tokens_for_user(self.owner)['access']
        self.admin_token = generate_jwt_tokens_for_user(self.admin)['access']
        self.member_token = generate_jwt_tokens_for_user(self.member)['access']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.owner_token}')
        resp = self.client.post(
            reverse('communities-list-create'),
            {'name': 'Role Test Club'},
            format='json',
        )
        self.slug = resp.data['data']['slug']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        self.client.post(reverse('communities-join', kwargs={'slug': self.slug}))
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.member_token}')
        self.client.post(reverse('communities-join', kwargs={'slug': self.slug}))

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.owner_token}')
        self.client.post(
            reverse('communities-member-role', kwargs={'slug': self.slug, 'user_id': self.admin.id}),
            {'role': 'admin'},
            format='json',
        )

    def test_member_cannot_escalate_or_moderate(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.member_token}')
        # Cannot promote self
        self.assertEqual(
            self.client.post(
                reverse('communities-member-role', kwargs={'slug': self.slug, 'user_id': self.member.id}),
                {'role': 'admin'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        # Cannot remove admin
        self.assertEqual(
            self.client.post(
                reverse('communities-member-remove', kwargs={'slug': self.slug, 'user_id': self.admin.id})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_admin_cannot_remove_owner_or_deactivate_community(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        self.assertEqual(
            self.client.post(
                reverse('communities-member-remove', kwargs={'slug': self.slug, 'user_id': self.owner.id})
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(reverse('communities-detail', kwargs={'slug': self.slug})).status_code,
            status.HTTP_403_FORBIDDEN,
        )
