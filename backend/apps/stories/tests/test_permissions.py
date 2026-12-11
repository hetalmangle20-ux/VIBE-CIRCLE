from datetime import timedelta
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.stories.models import Story

User = get_user_model()


class StoriesPermissionTests(APITestCase):
    """Authorization and privacy tests for Stories."""

    def setUp(self):
        self.owner = User.objects.create_user(
            email='owner@vibecircle.app',
            username='storyowner',
            display_name='Story Owner',
            password='StrongPassword123!',
        )
        self.other = User.objects.create_user(
            email='other@vibecircle.app',
            username='otheruser',
            display_name='Other User',
            password='StrongPassword123!',
        )
        self.story = Story.objects.create(
            user=self.owner,
            media_file='/media/stories/images/s.png',
            allow_replies=False,
            expires_at=timezone.now() + timedelta(hours=24),
        )
        self.private_story = Story.objects.create(
            user=self.owner,
            media_file='/media/stories/images/priv.png',
            visibility=Story.VISIBILITY_PRIVATE,
            expires_at=timezone.now() + timedelta(hours=24),
        )
        self.other_token = generate_jwt_tokens_for_user(self.other)['access']

    def test_unauthenticated_mutations_rejected(self):
        endpoints = [
            ('post', reverse('stories-create')),
            ('delete', reverse('stories-detail', kwargs={'story_id': self.story.id})),
            ('post', reverse('stories-view', kwargs={'story_id': self.story.id})),
            ('get', reverse('stories-viewers', kwargs={'story_id': self.story.id})),
            ('post', reverse('stories-reactions', kwargs={'story_id': self.story.id})),
            ('post', reverse('stories-replies', kwargs={'story_id': self.story.id})),
        ]
        for method, url in endpoints:
            resp = getattr(self.client, method)(url, {}, format='json')
            self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_non_owner_cannot_view_viewers_delete_or_access_private_story(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.other_token}')
        self.assertEqual(
            self.client.get(reverse('stories-viewers', kwargs={'story_id': self.story.id})).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(reverse('stories-detail', kwargs={'story_id': self.story.id})).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(reverse('stories-detail', kwargs={'story_id': self.private_story.id})).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        # Replies disabled
        self.assertEqual(
            self.client.post(
                reverse('stories-replies', kwargs={'story_id': self.story.id}),
                {'content': 'Blocked reply'},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
