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
from apps.posts.models import Post

User = get_user_model()


def _make_image(name: str = 'photo.png', color: str = 'red') -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new('RGB', (40, 30), color=color).save(buf, format='PNG')
    return SimpleUploadedFile(name, buf.getvalue(), content_type='image/png')


class PostsAPITests(APITestCase):
    """End-to-end API tests against MySQL for Posts."""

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

    def test_text_post_and_multi_image_upload_ordering_and_validation(self):
        self._auth(self.alex_token)
        url = reverse('posts-create')

        # Text-only post with hashtag and mention
        text_resp = self.client.post(
            url,
            {'content': 'Collaborating with @maya.lin on #shaders', 'location': 'Tokyo'},
            format='json',
        )
        self.assertEqual(text_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(text_resp.data['data']['post_type'], 'text')
        self.assertEqual(text_resp.data['data']['hashtags'], ['shaders'])
        self.assertEqual(text_resp.data['data']['mentions'], ['maya.lin'])

        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                # Invalid media rejected
                bad = SimpleUploadedFile('evil.png', b'not-an-image', content_type='image/png')
                bad_resp = self.client.post(url, {'media': [bad]}, format='multipart')
                self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

                # Oversized image rejected
                with patch('apps.core.storage.MAX_IMAGE_SIZE_BYTES', 10):
                    big_resp = self.client.post(url, {'media': [_make_image('big.png')]}, format='multipart')
                self.assertEqual(big_resp.status_code, status.HTTP_400_BAD_REQUEST)

                # Multiple images preserve position order and can be reordered
                img_resp = self.client.post(
                    url,
                    {
                        'content': 'Gallery drop #art',
                        'media': [_make_image('first.png', 'red'), _make_image('second.png', 'blue')],
                    },
                    format='multipart',
                )
                self.assertEqual(img_resp.status_code, status.HTTP_201_CREATED)
                self.assertEqual(img_resp.data['data']['post_type'], 'image')
                media = img_resp.data['data']['media']
                self.assertEqual(len(media), 2)
                self.assertEqual([m['position'] for m in media], [0, 1])

                # Reorder media
                post_id = img_resp.data['data']['id']
                reordered = self.client.patch(
                    reverse('posts-detail', kwargs={'post_id': post_id}),
                    {'media_order': [media[1]['id'], media[0]['id']], 'content': 'Updated drop #art'},
                    format='json',
                )
                self.assertEqual(reordered.status_code, status.HTTP_200_OK)
                self.assertTrue(reordered.data['data']['is_edited'])
                self.assertEqual(reordered.data['data']['media'][0]['id'], media[1]['id'])

                # Profile posts_count incremented to 2
                self.alex.profile.refresh_from_db()
                self.assertEqual(self.alex.profile.posts_count, 2)

                # Delete post decrements posts_count
                del_resp = self.client.delete(reverse('posts-detail', kwargs={'post_id': post_id}))
                self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
                self.alex.profile.refresh_from_db()
                self.assertEqual(self.alex.profile.posts_count, 1)

    def test_feed_pagination_visibility_and_user_posts(self):
        Post.objects.create(user=self.alex, content='Public 1', visibility=Post.VISIBILITY_PUBLIC)
        Post.objects.create(user=self.alex, content='Public 2', visibility=Post.VISIBILITY_PUBLIC)
        Post.objects.create(user=self.alex, content='Private 1', visibility=Post.VISIBILITY_PRIVATE)

        self._auth(self.maya_token)
        feed_url = reverse('posts-feed')
        page1 = self.client.get(f'{feed_url}?page_size=1')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page1.data['data']['results']), 1)
        self.assertIsNotNone(page1.data['data']['pagination']['next'])

        user_posts = self.client.get(reverse('posts-user', kwargs={'username': 'alex.rivera'}))
        self.assertEqual(user_posts.data['data']['pagination']['count'], 2)

    def test_likes_saves_shares_and_comments_flow(self):
        post = Post.objects.create(user=self.alex, content='Launch day!')
        self._auth(self.maya_token)

        # Like & idempotent duplicate like & unlike
        like_url = reverse('posts-like', kwargs={'post_id': post.id})
        l1 = self.client.post(like_url)
        l2 = self.client.post(like_url)
        self.assertEqual(l1.data['data']['likes_count'], 1)
        self.assertEqual(l2.data['data']['likes_count'], 1)
        unlike = self.client.delete(like_url)
        self.assertEqual(unlike.data['data']['likes_count'], 0)

        # Save & saved list & unsave
        save_url = reverse('posts-save', kwargs={'post_id': post.id})
        self.client.post(save_url)
        self.assertEqual(self.client.get(reverse('posts-saved')).data['data']['pagination']['count'], 1)
        self.client.delete(save_url)
        self.assertEqual(self.client.get(reverse('posts-saved')).data['data']['pagination']['count'], 0)

        # Share
        share_resp = self.client.post(reverse('posts-share', kwargs={'post_id': post.id}))
        self.assertEqual(share_resp.data['data']['shares_count'], 1)

        # Comment, reply, edit, and delete
        comments_url = reverse('posts-comments', kwargs={'post_id': post.id})
        c1 = self.client.post(comments_url, {'content': 'Congrats!'}, format='json')
        self.assertEqual(c1.status_code, status.HTTP_201_CREATED)
        c2 = self.client.post(
            comments_url,
            {'content': 'Thanks!', 'parent_comment': c1.data['data']['id']},
            format='json',
        )
        self.assertEqual(c2.status_code, status.HTTP_201_CREATED)

        # Edit own comment
        edit_c = self.client.patch(
            reverse('posts-comment-detail', kwargs={'comment_id': c1.data['data']['id']}),
            {'content': 'Huge congrats!'},
            format='json',
        )
        self.assertEqual(edit_c.status_code, status.HTTP_200_OK)
        self.assertTrue(edit_c.data['data']['is_edited'])

        # Delete own comment
        del_c = self.client.delete(
            reverse('posts-comment-detail', kwargs={'comment_id': c2.data['data']['id']})
        )
        self.assertEqual(del_c.status_code, status.HTTP_200_OK)
