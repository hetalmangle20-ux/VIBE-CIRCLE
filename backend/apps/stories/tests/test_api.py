import tempfile
from datetime import timedelta
from io import BytesIO

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.core.storage import get_media_storage
from apps.stories.models import Story
from apps.stories.services import cleanup_expired_stories

User = get_user_model()


def _make_image(name: str = 'story.png') -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new('RGB', (20, 36), color='cyan').save(buf, format='PNG')
    return SimpleUploadedFile(name, buf.getvalue(), content_type='image/png')


def _make_video(name: str = 'story.mp4') -> SimpleUploadedFile:
    return SimpleUploadedFile(name, b'\x00\x00\x00\x18ftypmp42', content_type='video/mp4')


class StoriesAPITests(APITestCase):
    """End-to-end API tests against MySQL for Stories."""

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

    def test_story_creation_validation_and_24h_expiry(self):
        self._auth(self.alex_token)
        url = reverse('stories-create')

        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                bad = SimpleUploadedFile('evil.png', b'not-an-image', content_type='image/png')
                self.assertEqual(
                    self.client.post(url, {'media_file': bad}, format='multipart').status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

                # Image story
                img_resp = self.client.post(
                    url,
                    {'media_file': _make_image(), 'caption': 'Studio lighting'},
                    format='multipart',
                )
                self.assertEqual(img_resp.status_code, status.HTTP_201_CREATED)
                self.assertEqual(img_resp.data['data']['media_type'], 'image')

                # Video story
                vid_resp = self.client.post(
                    url,
                    {'media_file': _make_video(), 'caption': 'Motion clip'},
                    format='multipart',
                )
                self.assertEqual(vid_resp.status_code, status.HTTP_201_CREATED)
                self.assertEqual(vid_resp.data['data']['media_type'], 'video')

                story = Story.objects.get(id=img_resp.data['data']['id'])
                delta = story.expires_at - story.created_at
                self.assertAlmostEqual(delta.total_seconds(), 24 * 3600, delta=10)

    def test_expired_story_exclusion_and_media_cleanup(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                self._auth(self.alex_token)
                s1_resp = self.client.post(
                    reverse('stories-create'),
                    {'media_file': _make_image('s1.png'), 'caption': 'Will expire'},
                    format='multipart',
                )
                s2_resp = self.client.post(
                    reverse('stories-create'),
                    {'media_file': _make_image('s2.png'), 'caption': 'Highlighted'},
                    format='multipart',
                )
                s1 = Story.objects.get(id=s1_resp.data['data']['id'])
                s2 = Story.objects.get(id=s2_resp.data['data']['id'])

                # Pin s2 to a highlight
                hl_resp = self.client.post(
                    reverse('stories-highlights'),
                    {'title': 'Favorites', 'story_ids': [str(s2.id)]},
                    format='json',
                )
                self.assertEqual(hl_resp.status_code, status.HTTP_201_CREATED)

                # Expire both stories past 24h grace window
                old_time = timezone.now() - timedelta(hours=30)
                Story.objects.filter(id__in=[s1.id, s2.id]).update(expires_at=old_time)

                # Excluded from active feed and detail
                feed_resp = self.client.get(reverse('stories-feed'))
                self.assertEqual(len(feed_resp.data['data']['results']), 0)
                self.assertEqual(
                    self.client.get(reverse('stories-detail', kwargs={'story_id': s1.id})).status_code,
                    status.HTTP_404_NOT_FOUND,
                )

                # Cleanup soft-deletes s1 & removes its file, while preserving highlighted s2
                cleaned = cleanup_expired_stories(grace_hours=24)
                self.assertEqual(cleaned, 1)
                s1.refresh_from_db()
                s2.refresh_from_db()
                self.assertTrue(s1.is_deleted)
                self.assertFalse(s2.is_deleted)

                storage = get_media_storage()
                s1_rel = s1.media_file.replace('/media/', '')
                s2_rel = s2.media_file.replace('/media/', '')
                self.assertFalse(storage.exists(s1_rel))
                self.assertTrue(storage.exists(s2_rel))

                # Idempotent second run
                self.assertEqual(cleanup_expired_stories(grace_hours=24), 0)

    def test_views_viewers_reactions_replies_and_delete(self):
        story = Story.objects.create(
            user=self.alex,
            media_file='/media/stories/images/active.png',
            caption='Behind the scenes',
            expires_at=timezone.now() + timedelta(hours=24),
        )

        # Maya views twice -> deduplicated to 1 view
        self._auth(self.maya_token)
        view_url = reverse('stories-view', kwargs={'story_id': story.id})
        v1 = self.client.post(view_url)
        v2 = self.client.post(view_url)
        self.assertTrue(v1.data['data']['counted'])
        self.assertFalse(v2.data['data']['counted'])
        self.assertEqual(v2.data['data']['views_count'], 1)

        # Feed shows seen=True for Maya
        feed = self.client.get(reverse('stories-feed'))
        self.assertEqual(len(feed.data['data']['results']), 1)
        self.assertTrue(feed.data['data']['results'][0]['seen'])

        # Maya reacts & replies
        react = self.client.post(
            reverse('stories-reactions', kwargs={'story_id': story.id}),
            {'emoji': '🔥'},
            format='json',
        )
        self.assertEqual(react.status_code, status.HTTP_200_OK)

        reply = self.client.post(
            reverse('stories-replies', kwargs={'story_id': story.id}),
            {'content': 'Awesome setup!'},
            format='json',
        )
        self.assertEqual(reply.status_code, status.HTTP_201_CREATED)

        # Alex checks viewers list and deletes story
        self._auth(self.alex_token)
        viewers = self.client.get(reverse('stories-viewers', kwargs={'story_id': story.id}))
        self.assertEqual(viewers.status_code, status.HTTP_200_OK)
        self.assertEqual(viewers.data['data']['pagination']['count'], 1)

        del_resp = self.client.delete(reverse('stories-detail', kwargs={'story_id': story.id}))
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.get(reverse('stories-detail', kwargs={'story_id': story.id})).status_code,
            status.HTTP_404_NOT_FOUND,
        )
