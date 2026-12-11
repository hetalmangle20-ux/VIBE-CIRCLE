from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.notifications.models import Notification
from apps.posts.models import Post

User = get_user_model()


class NotificationsAPITests(APITestCase):
    """End-to-end API & cross-module trigger tests against MySQL."""

    def setUp(self):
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
        self.alex_token = generate_jwt_tokens_for_user(self.alex)['access']
        self.maya_token = generate_jwt_tokens_for_user(self.maya)['access']

    def _auth(self, token: str):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_cross_module_triggers_filters_read_and_delete(self):
        # Maya follows Alex -> follow notification
        self._auth(self.maya_token)
        self.client.post(reverse('social-follow', kwargs={'user_id': self.alex.id}))

        # Alex creates post mentioning @maya.lin -> mention notification for Maya
        self._auth(self.alex_token)
        post_resp = self.client.post(
            reverse('posts-create'),
            {'content': 'Shoutout to @maya.lin!'},
            format='json',
        )
        post_id = post_resp.data['data']['id']

        # Maya likes and comments on Alex's post -> post_like + post_comment for Alex
        self._auth(self.maya_token)
        self.client.post(reverse('posts-like', kwargs={'post_id': post_id}))
        self.client.post(
            reverse('posts-comments', kwargs={'post_id': post_id}),
            {'content': 'Awesome!'},
            format='json',
        )

        # Maya sends Alex a message -> message notification for Alex
        conv_resp = self.client.post(
            reverse('messaging-conversations'),
            {'type': 'direct', 'participant_ids': [str(self.alex.id)]},
            format='json',
        )
        self.client.post(
            reverse('messaging-conversation-messages', kwargs={'conversation_id': conv_resp.data['data']['id']}),
            {'content': 'Hey Alex!'},
            format='json',
        )

        # Private community join request -> community_join_request for Alex
        self._auth(self.alex_token)
        comm_resp = self.client.post(
            reverse('communities-list-create'),
            {'name': 'Notif Club', 'privacy': 'private'},
            format='json',
        )
        slug = comm_resp.data['data']['slug']
        self._auth(self.maya_token)
        self.client.post(reverse('communities-join', kwargs={'slug': slug}))

        # Alex checks unread count (follow + post_like + post_comment + message + community_join_request = 5)
        self._auth(self.alex_token)
        unread = self.client.get(reverse('notifications-unread-count'))
        self.assertEqual(unread.data['data']['unread_count'], 5)

        # Filter by likes
        likes_only = self.client.get(f"{reverse('notifications-list')}?filter=likes")
        self.assertEqual(likes_only.data['data']['pagination']['count'], 1)
        notif_id = likes_only.data['data']['results'][0]['id']

        # Mark one as read
        self.assertEqual(
            self.client.post(reverse('notifications-mark-read', kwargs={'notification_id': notif_id})).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(self.client.get(reverse('notifications-unread-count')).data['data']['unread_count'], 4)

        # Mark all as read
        self.client.post(reverse('notifications-read-all'))
        self.assertEqual(self.client.get(reverse('notifications-unread-count')).data['data']['unread_count'], 0)

        # Delete one notification
        self.assertEqual(
            self.client.delete(reverse('notifications-delete', kwargs={'notification_id': notif_id})).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(Notification.objects.filter(recipient=self.alex).count(), 4)

    def test_preferences_and_blocked_user_suppression(self):
        self._auth(self.alex_token)
        pref_url = reverse('notifications-preferences')
        self.assertEqual(
            self.client.patch(pref_url, {'likes': False}, format='json').data['data']['likes'],
            False,
        )

        post = Post.objects.create(user=self.alex, content='Test post')
        self._auth(self.maya_token)
        self.client.post(reverse('posts-like', kwargs={'post_id': post.id}))

        # Likes preference is False -> no post_like notification created
        self.assertEqual(
            Notification.objects.filter(recipient=self.alex, notification_type=Notification.TYPE_POST_LIKE).count(),
            0,
        )

        # Comment creates notification, then blocking Maya hides it from Alex's list
        self.client.post(
            reverse('posts-comments', kwargs={'post_id': post.id}),
            {'content': 'Nice'},
            format='json',
        )
        self._auth(self.alex_token)
        self.assertEqual(self.client.get(reverse('notifications-unread-count')).data['data']['unread_count'], 1)

        self.client.post(reverse('social-block', kwargs={'user_id': self.maya.id}))
        self.assertEqual(self.client.get(reverse('notifications-unread-count')).data['data']['unread_count'], 0)
