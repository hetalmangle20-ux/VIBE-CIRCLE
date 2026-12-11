import uuid

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.moderation.models import ModerationAction, Report
from apps.notifications.models import Notification
from apps.posts.models import Post

User = get_user_model()


class ModerationAPITests(APITestCase):
    """End-to-end API, queue, enforcement, and JWT tests against MySQL."""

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
        self.alex = User.objects.create_user(
            email='alex@vibecircle.app',
            username='alex.rivera',
            display_name='Alex Rivera',
            password='StrongPassword123!',
        )
        self.maya = User.objects.create_user(
            email='maya@vibecircle.app',
            username='maya.lin',
            display_name='Maya Lin',
            password='StrongPassword123!',
        )
        self.post = Post.objects.create(user=self.maya, content='Reported post content')

        self.super_token = generate_jwt_tokens_for_user(self.superadmin)['access']
        self.mod_token = generate_jwt_tokens_for_user(self.mod)['access']
        self.alex_token = generate_jwt_tokens_for_user(self.alex)['access']
        self.maya_token = generate_jwt_tokens_for_user(self.maya)['access']

    def _auth(self, token: str):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_reporting_dedup_validation_and_moderator_queue_flow(self):
        self._auth(self.alex_token)
        submit_url = reverse('moderation-report-submit')

        # Invalid target rejected
        self.assertEqual(
            self.client.post(
                submit_url,
                {'target_type': 'post', 'target_id': str(uuid.uuid4()), 'reason': 'spam'},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Invalid reason rejected
        self.assertEqual(
            self.client.post(
                submit_url,
                {'target_type': 'post', 'target_id': str(self.post.id), 'reason': 'invalid_reason'},
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Valid report + duplicate deduplication
        r1 = self.client.post(
            submit_url,
            {
                'target_type': 'post',
                'target_id': str(self.post.id),
                'reason': 'spam',
                'description': 'Repeated spam link',
            },
            format='json',
        )
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
        self.assertNotIn('moderator_notes', r1.data['data'])
        report_id = r1.data['data']['id']

        r2 = self.client.post(
            submit_url,
            {'target_type': 'post', 'target_id': str(self.post.id), 'reason': 'spam'},
            format='json',
        )
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        self.assertEqual(r2.data['data']['id'], report_id)

        # My reports list
        my_list = self.client.get(reverse('moderation-my-reports'))
        self.assertEqual(my_list.data['data']['pagination']['count'], 1)

        # Moderator assigns, adds internal notes, escalates, and resolves via action
        self._auth(self.mod_token)
        queue = self.client.get(f"{reverse('moderation-queue')}?status=pending&reason=spam")
        self.assertEqual(queue.data['data']['pagination']['count'], 1)

        self.assertEqual(
            self.client.post(
                reverse('moderation-report-assign', kwargs={'report_id': report_id}),
                {},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.patch(
                reverse('moderation-report-detail', kwargs={'report_id': report_id}),
                {'moderator_notes': 'Confidential investigation note'},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.post(
                reverse('moderation-report-escalate', kwargs={'report_id': report_id}),
                {'resolution_details': 'Escalated to senior review'},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )

        # Issue content_removed action linked to report -> hides post & notifies Maya
        action_resp = self.client.post(
            reverse('moderation-actions'),
            {
                'target_user_id': str(self.maya.id),
                'action_type': 'content_removed',
                'reason': 'Violated spam policy',
                'target_type': 'post',
                'target_id': str(self.post.id),
                'related_report_id': report_id,
            },
            format='json',
        )
        self.assertEqual(action_resp.status_code, status.HTTP_201_CREATED)
        self.post.refresh_from_db()
        self.assertTrue(self.post.is_deleted)

        # Confidential moderator_notes still hidden from reporter
        self._auth(self.alex_token)
        my_detail = self.client.get(reverse('moderation-my-report-detail', kwargs={'report_id': report_id}))
        self.assertEqual(my_detail.data['data']['status'], Report.STATUS_ACTION_TAKEN)
        self.assertNotIn('moderator_notes', my_detail.data['data'])

        # Maya received notification without confidential notes
        self.assertEqual(
            Notification.objects.filter(recipient=self.maya, target_type='moderation_action').count(),
            1,
        )

    def test_temporary_restriction_suspension_ban_and_reinstatement(self):
        self._auth(self.mod_token)
        actions_url = reverse('moderation-actions')

        # 1. Temporary restriction blocks posting, commenting, and messaging
        self.client.post(
            actions_url,
            {
                'target_user_id': str(self.maya.id),
                'action_type': 'user_restricted',
                'reason': 'Cooldown',
                'duration_hours': 24,
                'can_post': False,
                'can_comment': False,
                'can_message': False,
            },
            format='json',
        )

        self._auth(self.maya_token)
        self.assertEqual(
            self.client.post(reverse('posts-create'), {'content': 'Blocked post'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        other_post = Post.objects.create(user=self.alex, content='Alex post')
        self.assertEqual(
            self.client.post(
                reverse('posts-comments', kwargs={'post_id': other_post.id}),
                {'content': 'Blocked comment'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # 2. Suspension immediately blocks already-issued JWT access token!
        self._auth(self.mod_token)
        self.client.post(
            actions_url,
            {
                'target_user_id': str(self.maya.id),
                'action_type': 'user_suspended',
                'reason': 'Repeated abuse',
                'duration_hours': 48,
            },
            format='json',
        )
        self._auth(self.maya_token)
        self.assertEqual(
            self.client.get(reverse('profile-me')).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # 3. Permanent ban cannot have duration_hours
        self._auth(self.mod_token)
        self.assertEqual(
            self.client.post(
                actions_url,
                {
                    'target_user_id': str(self.maya.id),
                    'action_type': 'user_banned',
                    'reason': 'Severe violation',
                    'duration_hours': 24,
                },
                format='json',
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # 4. Reinstatement restores access while preserving immutable audit history
        self.client.post(
            actions_url,
            {
                'target_user_id': str(self.maya.id),
                'action_type': 'account_reinstated',
                'reason': 'Appeal approved',
            },
            format='json',
        )
        self._auth(self.maya_token)
        self.assertEqual(self.client.get(reverse('profile-me')).status_code, status.HTTP_200_OK)

        self._auth(self.mod_token)
        hist = self.client.get(reverse('moderation-user-history', kwargs={'user_id': self.maya.id}))
        self.assertEqual(hist.data['data']['pagination']['count'], 3)
        self.assertEqual(ModerationAction.objects.filter(target_user=self.maya).count(), 3)

    def test_stats_my_status_and_moderators_endpoints(self):
        # Regular user can read own safe moderation status, cannot read stats or moderators
        self._auth(self.maya_token)
        my_status = self.client.get(reverse('moderation-my-status'))
        self.assertEqual(my_status.status_code, status.HTTP_200_OK)
        self.assertEqual(my_status.data['data']['status'], 'active')
        self.assertTrue(my_status.data['data']['can_post'])
        self.assertEqual(self.client.get(reverse('moderation-stats')).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(reverse('moderation-moderators')).status_code, status.HTTP_403_FORBIDDEN)

        # Moderator can read stats, cannot read SuperAdmin moderators list
        self._auth(self.mod_token)
        stats_res = self.client.get(reverse('moderation-stats'))
        self.assertEqual(stats_res.status_code, status.HTTP_200_OK)
        self.assertIn('total_reports', stats_res.data['data'])
        self.assertIn('recent_actions', stats_res.data['data'])
        self.assertEqual(self.client.get(reverse('moderation-moderators')).status_code, status.HTTP_403_FORBIDDEN)

        # SuperAdmin can list moderators
        self._auth(self.super_token)
        mods_res = self.client.get(reverse('moderation-moderators'))
        self.assertEqual(mods_res.status_code, status.HTTP_200_OK)
        usernames = [u['username'] for u in mods_res.data['data']['results']]
        self.assertIn('moderator', usernames)
        self.assertIn('superadmin', usernames)

        # /api/v1/auth/me/ exposes is_staff and is_superuser
        me_res = self.client.get('/api/v1/auth/me/')
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertTrue(me_res.data['data']['is_superuser'])
        self.assertTrue(me_res.data['data']['is_staff'])
