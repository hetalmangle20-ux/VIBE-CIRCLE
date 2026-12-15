from datetime import timedelta
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.posts.models import Post, PostLike
from apps.reels.models import Reel, ReelView
from apps.social.models import Follow

User = get_user_model()


class CreatorAnalyticsAPITests(APITestCase):
    """Verify period-accurate analytics aggregation from timestamped events."""

    def setUp(self):
        self.creator = User.objects.create_user(
            email='creator.analytics@vibecircle.app',
            username='creator.analytics',
            display_name='Creator',
            password='StrongPassword123!',
        )
        self.fan = User.objects.create_user(
            email='fan.analytics@vibecircle.app',
            username='fan.analytics',
            display_name='Fan',
            password='StrongPassword123!',
        )

    def test_period_analytics_counts_recent_events_and_marks_untracked_null(self):
        now = timezone.now()
        old_date = now - timedelta(days=20)

        post = Post.objects.create(user=self.creator, content='Analytics post')
        Post.objects.filter(id=post.id).update(created_at=old_date)

        # Recent like on an older post MUST appear in 7d total_likes
        PostLike.objects.create(post=post, user=self.fan)

        # Older follow outside 7d should appear in 30d followers_gained, not 7d
        follow = Follow.objects.create(follower=self.fan, following=self.creator)
        Follow.objects.filter(id=follow.id).update(created_at=old_date)

        reel = Reel.objects.create(
            user=self.creator,
            title='Analytics Reel',
            video_file='https://example.com/reel.mp4',
        )
        ReelView.objects.create(reel=reel, user=self.fan, viewer_key='fan-1')

        self.client.force_authenticate(user=self.creator)

        resp_7d = self.client.get(reverse('profile-me-analytics'), {'range': '7d'})
        self.assertEqual(resp_7d.status_code, status.HTTP_200_OK)
        data_7d = resp_7d.data['data']
        self.assertEqual(data_7d['total_likes'], 1)
        self.assertEqual(data_7d['total_reel_views'], 1)
        self.assertEqual(data_7d['followers_gained'], 0)
        self.assertIsNone(data_7d['profile_views'])
        self.assertIsNone(data_7d['post_reach'])

        resp_30d = self.client.get(reverse('profile-me-analytics'), {'range': '30d'})
        self.assertEqual(resp_30d.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_30d.data['data']['followers_gained'], 1)
