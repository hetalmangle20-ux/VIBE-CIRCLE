from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.reels.models import Reel, ReelComment

User = get_user_model()


class ReelsPermissionTests(APITestCase):
    """Authorization and ownership tests for Reels."""

    def setUp(self):
        self.owner = User.objects.create_user(
            email='owner@vibecircle.app',
            username='reelowner',
            display_name='Reel Owner',
            password='StrongPassword123!',
        )
        self.other = User.objects.create_user(
            email='other@vibecircle.app',
            username='otheruser',
            display_name='Other User',
            password='StrongPassword123!',
        )
        self.third = User.objects.create_user(
            email='third@vibecircle.app',
            username='thirduser',
            display_name='Third User',
            password='StrongPassword123!',
        )
        self.reel = Reel.objects.create(
            user=self.owner,
            title='My Reel',
            video_file='/media/reels/videos/my.mp4',
        )
        self.comment = ReelComment.objects.create(
            reel=self.reel,
            user=self.other,
            content='Nice!',
        )
        self.owner_token = generate_jwt_tokens_for_user(self.owner)['access']
        self.third_token = generate_jwt_tokens_for_user(self.third)['access']

    def test_unauthenticated_mutations_rejected(self):
        endpoints = [
            ('post', reverse('reels-create')),
            ('patch', reverse('reels-detail', kwargs={'reel_id': self.reel.id})),
            ('delete', reverse('reels-detail', kwargs={'reel_id': self.reel.id})),
            ('post', reverse('reels-like', kwargs={'reel_id': self.reel.id})),
            ('post', reverse('reels-save', kwargs={'reel_id': self.reel.id})),
            ('post', reverse('reels-comments', kwargs={'reel_id': self.reel.id})),
            ('get', reverse('reels-saved')),
        ]
        for method, url in endpoints:
            resp = getattr(self.client, method)(url, {}, format='json')
            self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_non_owner_cannot_update_or_delete_reel(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.third_token}')
        detail_url = reverse('reels-detail', kwargs={'reel_id': self.reel.id})
        self.assertEqual(
            self.client.patch(detail_url, {'title': 'Hacked'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(detail_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_comment_deletion_permissions(self):
        del_url = reverse('reels-comment-delete', kwargs={'comment_id': self.comment.id})

        # Third party cannot delete another user's comment
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.third_token}')
        self.assertEqual(self.client.delete(del_url).status_code, status.HTTP_403_FORBIDDEN)

        # Reel owner CAN moderate/delete comment on their own reel
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.owner_token}')
        self.assertEqual(self.client.delete(del_url).status_code, status.HTTP_200_OK)
