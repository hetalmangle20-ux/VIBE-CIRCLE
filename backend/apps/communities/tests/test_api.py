import tempfile
from io import BytesIO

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


def _make_image(name: str = 'avatar.png') -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new('RGB', (24, 24), color='teal').save(buf, format='PNG')
    return SimpleUploadedFile(name, buf.getvalue(), content_type='image/png')


class CommunitiesAPITests(APITestCase):
    """End-to-end API tests against MySQL for Communities and Post integration."""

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

    def test_public_community_lifecycle_media_posts_and_deactivation(self):
        self._auth(self.alex_token)
        list_url = reverse('communities-list-create')

        # Create public community
        create_resp = self.client.post(
            list_url,
            {
                'name': 'Motion Design Lab',
                'description': 'Daily 3D & shader loops',
                'category': 'Design',
                'rules': ['Be constructive', 'Credit artists'],
            },
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        slug = create_resp.data['data']['slug']
        self.assertEqual(slug, 'motion-design-lab')

        # Duplicate slug rejected
        dup_resp = self.client.post(
            list_url,
            {'name': 'Motion Design Lab 2', 'slug': 'motion-design-lab'},
            format='json',
        )
        self.assertEqual(dup_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Upload avatar & cover
        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                media_resp = self.client.post(
                    reverse('communities-media', kwargs={'slug': slug}),
                    {'avatar': _make_image(), 'cover_image': _make_image('cover.png')},
                    format='multipart',
                )
                self.assertEqual(media_resp.status_code, status.HTTP_200_OK)
                self.assertTrue(media_resp.data['data']['avatar'].startswith('/media/communities/avatars/'))

        # Maya joins & publishes a community post + a personal post
        self._auth(self.maya_token)
        join_resp = self.client.post(reverse('communities-join', kwargs={'slug': slug}))
        self.assertEqual(join_resp.data['data']['status'], 'member')

        personal = Post.objects.create(user=self.maya, content='Personal post')
        comm_post = self.client.post(
            reverse('communities-posts', kwargs={'slug': slug}),
            {'content': 'Community shader drop'},
            format='json',
        )
        self.assertEqual(comm_post.status_code, status.HTTP_201_CREATED)
        self.assertEqual(
            self.client.get(reverse('communities-posts', kwargs={'slug': slug})).data['data']['pagination'] is not None,
            True,
        )

        # Maya leaves
        self.assertEqual(
            self.client.post(reverse('communities-leave', kwargs={'slug': slug})).status_code,
            status.HTTP_200_OK,
        )

        # Owner deactivates community -> personal post remains intact
        self._auth(self.alex_token)
        self.assertEqual(
            self.client.delete(reverse('communities-detail', kwargs={'slug': slug})).status_code,
            status.HTTP_200_OK,
        )
        self.assertTrue(Post.objects.filter(id=personal.id, is_deleted=False).exists())

    def test_private_community_join_requests_roles_and_post_visibility(self):
        self._auth(self.alex_token)
        priv_resp = self.client.post(
            reverse('communities-list-create'),
            {'name': 'VIP Synth Club', 'privacy': 'private'},
            format='json',
        )
        slug = priv_resp.data['data']['slug']

        # Non-member cannot view private community detail or posts
        self._auth(self.maya_token)
        self.assertEqual(
            self.client.get(reverse('communities-detail', kwargs={'slug': slug})).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.get(reverse('communities-posts', kwargs={'slug': slug})).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Maya requests to join
        req_resp = self.client.post(reverse('communities-join', kwargs={'slug': slug}))
        self.assertEqual(req_resp.data['data']['status'], 'pending')
        req_id = req_resp.data['data']['request_id']

        # Owner approves Maya & promotes Maya to moderator
        self._auth(self.alex_token)
        self.assertEqual(
            self.client.post(
                reverse('communities-request-approve', kwargs={'slug': slug, 'request_id': req_id})
            ).status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.post(
                reverse('communities-member-role', kwargs={'slug': slug, 'user_id': self.maya.id}),
                {'role': 'moderator'},
                format='json',
            ).status_code,
            status.HTTP_200_OK,
        )

        # Maya can now post in private community; Kai (non-member) still cannot see it
        self._auth(self.maya_token)
        p_resp = self.client.post(
            reverse('communities-posts', kwargs={'slug': slug}),
            {'content': 'Secret synth patch'},
            format='json',
        )
        self.assertEqual(p_resp.status_code, status.HTTP_201_CREATED)
        priv_post_id = p_resp.data['data']['id']

        self._auth(self.kai_token)
        self.assertEqual(
            self.client.get(reverse('posts-detail', kwargs={'post_id': priv_post_id})).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        # Excluded from public home feed as well
        feed_ids = [p['id'] for p in self.client.get(reverse('posts-feed')).data['data']['results']]
        self.assertNotIn(priv_post_id, feed_ids)
