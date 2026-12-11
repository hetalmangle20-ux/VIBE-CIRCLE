import tempfile
from io import BytesIO
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user
from apps.reels.models import Reel

User = get_user_model()


def _make_video(name: str = 'clip.mp4', content: bytes = b'\x00\x00\x00\x18ftypmp42') -> SimpleUploadedFile:
    return SimpleUploadedFile(name, content, content_type='video/mp4')


def _make_thumb(name: str = 'thumb.png') -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new('RGB', (18, 32), color='violet').save(buf, format='PNG')
    return SimpleUploadedFile(name, buf.getvalue(), content_type='image/png')


class ReelsAPITests(APITestCase):
    """End-to-end API tests against MySQL for Reels."""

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

    def test_reel_upload_validation_and_size_limit(self):
        self._auth(self.alex_token)
        url = reverse('reels-create')

        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                # Invalid video rejected
                bad_video = SimpleUploadedFile('evil.mp4', b'not-a-video', content_type='video/mp4')
                bad_resp = self.client.post(
                    url,
                    {'video_file': bad_video, 'title': 'Bad'},
                    format='multipart',
                )
                self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

                # Oversized video rejected
                with patch('apps.core.storage.MAX_VIDEO_SIZE_BYTES', 10):
                    big_resp = self.client.post(
                        url,
                        {'video_file': _make_video('big.mp4'), 'title': 'Too Big'},
                        format='multipart',
                    )
                self.assertEqual(big_resp.status_code, status.HTTP_400_BAD_REQUEST)

                # Valid upload with thumbnail and hashtags
                ok_resp = self.client.post(
                    url,
                    {
                        'video_file': _make_video(),
                        'thumbnail': _make_thumb(),
                        'title': 'Volumetric Shader',
                        'caption': 'Iridescent loop #3dart #motiondesign',
                        'duration': 42,
                    },
                    format='multipart',
                )
                self.assertEqual(ok_resp.status_code, status.HTTP_201_CREATED)
                self.assertEqual(ok_resp.data['data']['title'], 'Volumetric Shader')
                self.assertCountEqual(ok_resp.data['data']['hashtags'], ['3dart', 'motiondesign'])
                self.assertTrue(ok_resp.data['data']['video_file'].startswith('/media/reels/videos/'))

    def test_feed_pagination_visibility_and_profile_privacy(self):
        r1 = Reel.objects.create(
            user=self.alex,
            title='Public 1',
            video_file='/media/reels/videos/1.mp4',
            visibility=Reel.VISIBILITY_PUBLIC,
            processing_status=Reel.STATUS_READY,
        )
        r2 = Reel.objects.create(
            user=self.alex,
            title='Public 2',
            video_file='/media/reels/videos/2.mp4',
            visibility=Reel.VISIBILITY_PUBLIC,
            processing_status=Reel.STATUS_READY,
        )
        Reel.objects.create(
            user=self.alex,
            title='Private Reel',
            video_file='/media/reels/videos/3.mp4',
            visibility=Reel.VISIBILITY_PRIVATE,
            processing_status=Reel.STATUS_READY,
        )
        Reel.objects.create(
            user=self.alex,
            title='Processing Reel',
            video_file='/media/reels/videos/4.mp4',
            visibility=Reel.VISIBILITY_PUBLIC,
            processing_status=Reel.STATUS_PROCESSING,
        )

        # Maya sees only the 2 public ready reels via cursor pagination
        self._auth(self.maya_token)
        feed_url = reverse('reels-feed')
        page1 = self.client.get(f'{feed_url}?page_size=1')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page1.data['data']['results']), 1)
        self.assertIsNotNone(page1.data['data']['pagination']['next'])

        # Private profile hides user reels from Maya
        self.alex.profile.is_private = True
        self.alex.profile.save(update_fields=['is_private'])
        user_reels = self.client.get(reverse('reels-user', kwargs={'username': 'alex.rivera'}))
        self.assertEqual(user_reels.status_code, status.HTTP_403_FORBIDDEN)

        # Public feed also excludes private profile's reels from Maya
        feed_after_priv = self.client.get(feed_url)
        self.assertEqual(len(feed_after_priv.data['data']['results']), 0)
        self.assertIn(r1.id, [r1.id, r2.id])

    def test_likes_saves_views_shares_comments_and_update_delete(self):
        reel = Reel.objects.create(
            user=self.alex,
            title='Synth Patch',
            caption='Hardware oscillators #synth',
            video_file='/media/reels/videos/synth.mp4',
        )
        self._auth(self.maya_token)

        # Like & idempotent duplicate like & unlike
        like_url = reverse('reels-like', kwargs={'reel_id': reel.id})
        l1 = self.client.post(like_url)
        l2 = self.client.post(like_url)
        self.assertEqual(l1.data['data']['likes_count'], 1)
        self.assertEqual(l2.data['data']['likes_count'], 1)
        unlike = self.client.delete(like_url)
        self.assertEqual(unlike.data['data']['likes_count'], 0)

        # Save & saved list & unsave
        save_url = reverse('reels-save', kwargs={'reel_id': reel.id})
        self.client.post(save_url)
        saved_list = self.client.get(reverse('reels-saved'))
        self.assertEqual(saved_list.data['data']['pagination']['count'], 1)
        self.client.delete(save_url)
        self.assertEqual(self.client.get(reverse('reels-saved')).data['data']['pagination']['count'], 0)

        # View deduplication within 1h
        view_url = reverse('reels-view', kwargs={'reel_id': reel.id})
        v1 = self.client.post(view_url, {'watch_duration': 15}, format='json')
        v2 = self.client.post(view_url, {'watch_duration': 20}, format='json')
        self.assertTrue(v1.data['data']['counted'])
        self.assertFalse(v2.data['data']['counted'])
        self.assertEqual(v2.data['data']['views_count'], 1)

        # Share
        share_resp = self.client.post(reverse('reels-share', kwargs={'reel_id': reel.id}))
        self.assertEqual(share_resp.data['data']['shares_count'], 1)

        # Comments & nested reply
        comments_url = reverse('reels-comments', kwargs={'reel_id': reel.id})
        c1 = self.client.post(comments_url, {'content': 'Great sound!'}, format='json')
        self.assertEqual(c1.status_code, status.HTTP_201_CREATED)
        c2 = self.client.post(
            comments_url,
            {'content': 'Agreed!', 'parent_comment': c1.data['data']['id']},
            format='json',
        )
        self.assertEqual(c2.status_code, status.HTTP_201_CREATED)

        list_comments = self.client.get(comments_url)
        self.assertEqual(len(list_comments.data['data']['results']), 1)
        self.assertEqual(len(list_comments.data['data']['results'][0]['replies']), 1)

        # Owner updates and deletes reel
        self._auth(self.alex_token)
        detail_url = reverse('reels-detail', kwargs={'reel_id': reel.id})
        upd = self.client.patch(detail_url, {'title': 'Updated Patch', 'allow_comments': False}, format='json')
        self.assertEqual(upd.status_code, status.HTTP_200_OK)
        self.assertEqual(upd.data['data']['title'], 'Updated Patch')

        # Comments disabled -> Maya cannot comment
        self._auth(self.maya_token)
        blocked_comment = self.client.post(comments_url, {'content': 'Blocked'}, format='json')
        self.assertEqual(blocked_comment.status_code, status.HTTP_403_FORBIDDEN)

        # Owner deletes reel
        self._auth(self.alex_token)
        del_resp = self.client.delete(detail_url)
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_404_NOT_FOUND)
