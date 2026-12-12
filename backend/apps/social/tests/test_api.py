from datetime import timedelta

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.posts.models import Post
from apps.reels.models import Reel
from apps.social.services import reconcile_all_profile_follow_counts
from apps.stories.models import Story

User = get_user_model()


class SocialConnectionsAPITests(APITestCase):
    """End-to-end API & cross-module integration tests against MySQL."""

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
        self.kai = User.objects.create_user(
            email='kai@vibecircle.app',
            username='kai.zen',
            display_name='Kai Zen',
            password='StrongPassword123!',
        )
        self.alex_token = generate_jwt_tokens_for_user(self.alex)['access']
        self.maya_token = generate_jwt_tokens_for_user(self.maya)['access']
        self.kai_token = generate_jwt_tokens_for_user(self.kai)['access']

    def _auth(self, token: str):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_public_follow_unfollow_counters_and_suggestions(self):
        self._auth(self.alex_token)

        # Self-follow rejected
        self.assertEqual(
            self.client.post(reverse('social-follow', kwargs={'user_id': self.alex.id})).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Follow Maya & duplicate follow idempotent
        f_url = reverse('social-follow', kwargs={'user_id': self.maya.id})
        r1 = self.client.post(f_url)
        r2 = self.client.post(f_url)
        self.assertEqual(r1.status_code, status.HTTP_200_OK)
        self.assertTrue(r1.data['data']['created'])
        self.assertFalse(r2.data['data']['created'])

        self.alex.profile.refresh_from_db()
        self.maya.profile.refresh_from_db()
        self.assertEqual(self.alex.profile.following_count, 1)
        self.assertEqual(self.maya.profile.followers_count, 1)

        # Status, followers, following, suggestions
        status_resp = self.client.get(reverse('social-status', kwargs={'user_id': self.maya.id}))
        self.assertTrue(status_resp.data['data']['is_following'])

        followers = self.client.get(reverse('social-followers', kwargs={'user_id': self.maya.id}))
        self.assertEqual(followers.data['data']['pagination']['count'], 1)

        following = self.client.get(reverse('social-following', kwargs={'user_id': self.alex.id}))
        self.assertEqual(following.data['data']['pagination']['count'], 1)

        suggestions = self.client.get(reverse('social-suggestions'))
        suggested_ids = [u['id'] for u in suggestions.data['data']['results']]
        self.assertIn(str(self.kai.id), suggested_ids)
        self.assertNotIn(str(self.maya.id), suggested_ids)

        # Unfollow decrements counters
        self.client.delete(f_url)
        self.alex.profile.refresh_from_db()
        self.maya.profile.refresh_from_db()
        self.assertEqual(self.alex.profile.following_count, 0)
        self.assertEqual(self.maya.profile.followers_count, 0)

    def test_private_follow_request_accept_reject_cancel_and_visibility(self):
        self.maya.profile.is_private = True
        self.maya.profile.location = 'Seoul'
        self.maya.profile.save()
        Post.objects.create(user=self.maya, content='Private follower post', visibility=Post.VISIBILITY_FOLLOWERS)

        # Alex requests to follow Maya
        self._auth(self.alex_token)
        req1 = self.client.post(reverse('social-follow', kwargs={'user_id': self.maya.id}))
        self.assertEqual(req1.data['data']['status'], 'requested')
        req_id = req1.data['data']['request_id']

        # Duplicate pending request returns same request
        req2 = self.client.post(reverse('social-follow', kwargs={'user_id': self.maya.id}))
        self.assertFalse(req2.data['data']['created'])

        # Cancel outgoing request
        self.assertEqual(
            self.client.delete(reverse('social-follow-request-cancel', kwargs={'request_id': req_id})).status_code,
            status.HTTP_200_OK,
        )

        # Re-request and Maya rejects, then re-request and Maya accepts
        req3 = self.client.post(reverse('social-follow', kwargs={'user_id': self.maya.id}))
        req3_id = req3.data['data']['request_id']

        self._auth(self.maya_token)
        self.assertEqual(
            self.client.post(reverse('social-follow-request-reject', kwargs={'request_id': req3_id})).status_code,
            status.HTTP_200_OK,
        )

        self._auth(self.alex_token)
        req4 = self.client.post(reverse('social-follow', kwargs={'user_id': self.maya.id}))
        req4_id = req4.data['data']['request_id']

        self._auth(self.maya_token)
        self.assertEqual(
            self.client.post(reverse('social-follow-request-accept', kwargs={'request_id': req4_id})).status_code,
            status.HTTP_200_OK,
        )

        # Approved follower Alex now sees Maya's full profile and following feed post
        self._auth(self.alex_token)
        prof_resp = self.client.get(reverse('profile-public', kwargs={'username': 'maya.lin'}))
        self.assertEqual(prof_resp.data['data']['location'], 'Seoul')

        feed_resp = self.client.get(f"{reverse('posts-feed')}?tab=following")
        self.assertEqual(len(feed_resp.data['data']['results']), 1)

    def test_block_restrictions_across_profiles_messaging_posts_reels_stories(self):
        # Alex follows Maya first, and Maya creates a post, reel, story
        self._auth(self.alex_token)
        self.client.post(reverse('social-follow', kwargs={'user_id': self.maya.id}))
        post = Post.objects.create(user=self.maya, content='Maya post')
        reel = Reel.objects.create(user=self.maya, title='Maya reel', video_file='/media/r.mp4')
        story = Story.objects.create(
            user=self.maya,
            media_file='/media/s.png',
            expires_at=timezone.now() + timedelta(hours=24),
        )

        # Alex blocks Maya -> severs follow & updates counters
        block_resp = self.client.post(reverse('social-block', kwargs={'user_id': self.maya.id}))
        self.assertEqual(block_resp.status_code, status.HTTP_200_OK)
        self.alex.profile.refresh_from_db()
        self.maya.profile.refresh_from_db()
        self.assertEqual(self.alex.profile.following_count, 0)
        self.assertEqual(self.maya.profile.followers_count, 0)

        # Blocked user hidden in Profiles, Posts, Reels, Stories, and blocked in Messaging
        self.assertEqual(
            self.client.get(reverse('profile-public', kwargs={'username': 'maya.lin'})).status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.get(reverse('posts-detail', kwargs={'post_id': post.id})).status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.get(reverse('reels-detail', kwargs={'reel_id': reel.id})).status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.get(reverse('stories-detail', kwargs={'story_id': story.id})).status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.post(
                reverse('messaging-conversations'),
                {'type': 'direct', 'participant_ids': [str(self.maya.id)]},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Blocked list and unblock
        blocked_list = self.client.get(reverse('social-blocked'))
        self.assertEqual(blocked_list.data['data']['pagination']['count'], 1)
        self.client.delete(reverse('social-block', kwargs={'user_id': self.maya.id}))
        self.assertEqual(
            self.client.get(reverse('profile-public', kwargs={'username': 'maya.lin'})).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(reconcile_all_profile_follow_counts(), 0)
