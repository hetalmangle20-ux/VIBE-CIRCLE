from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.moderation.models import Report

User = get_user_model()


class ModerationPermissionTests(APITestCase):
    """Role boundary and IDOR protection tests for Moderation."""

    def setUp(self):
        self.superadmin = User.objects.create_superuser(
            email='admin@vibecircle.app',
            username='superadmin',
            password='StrongPassword123!',
        )
        self.mod = User.objects.create_user(
            email='mod@vibecircle.app',
            username='moderator',
            display_name='Moderator',
            password='StrongPassword123!',
            is_staff=True,
        )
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
        self.report = Report.objects.create(
            reporter=self.u1,
            reported_user=self.u2,
            target_type=Report.TARGET_USER,
            target_id=self.u2.id,
            reason=Report.REASON_HARASSMENT,
        )
        self.super_token = generate_jwt_tokens_for_user(self.superadmin)['access']
        self.mod_token = generate_jwt_tokens_for_user(self.mod)['access']
        self.u2_token = generate_jwt_tokens_for_user(self.u2)['access']

    def test_regular_user_cannot_access_moderator_or_other_user_reports(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.u2_token}')
        forbidden_urls = [
            ('get', reverse('moderation-queue')),
            ('get', reverse('moderation-report-detail', kwargs={'report_id': self.report.id})),
            ('get', reverse('moderation-actions')),
            ('post', reverse('moderation-actions')),
            ('get', reverse('moderation-user-history', kwargs={'user_id': self.u1.id})),
            ('get', reverse('moderation-my-report-detail', kwargs={'report_id': self.report.id})),
            ('post', reverse('moderation-user-role', kwargs={'user_id': self.u1.id})),
        ]
        for method, url in forbidden_urls:
            resp = getattr(self.client, method)(url, {}, format='json')
            self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_moderator_cannot_promote_roles_or_ban_superadmin(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.mod_token}')
        self.assertEqual(
            self.client.post(
                reverse('moderation-user-role', kwargs={'user_id': self.u1.id}),
                {'is_moderator': True},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                reverse('moderation-actions'),
                {
                    'target_user_id': str(self.superadmin.id),
                    'action_type': 'user_banned',
                    'reason': 'Invalid escalation',
                },
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # SuperAdmin can grant moderator role
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.super_token}')
        ok = self.client.post(
            reverse('moderation-user-role', kwargs={'user_id': self.u1.id}),
            {'is_moderator': True},
            format='json',
        )
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        self.u1.refresh_from_db()
        self.assertTrue(self.u1.is_staff)
