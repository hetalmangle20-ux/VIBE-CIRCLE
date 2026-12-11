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

User = get_user_model()


def _make_test_image(name: str = 'avatar.png', fmt: str = 'PNG') -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new('RGB', (32, 32), color='purple').save(buf, format=fmt)
    return SimpleUploadedFile(name, buf.getvalue(), content_type=f'image/{fmt.lower()}')


class ProfilesAPITests(APITestCase):
    """End-to-end API tests against MySQL for user profiles."""

    def setUp(self):
        self.user = User.objects.create_user(
            email='alex@vibecircle.app',
            username='alex.rivera',
            display_name='Alex Rivera',
            bio='Visual creator',
            password='StrongPassword123!',
        )
        self.other = User.objects.create_user(
            email='maya@vibecircle.app',
            username='maya.lin',
            display_name='Maya Lin',
            bio='3D artist',
            password='StrongPassword123!',
        )
        self.tokens = generate_jwt_tokens_for_user(self.user)
        self.auth_header = f"Bearer {self.tokens['access']}"

    def test_own_profile_retrieval(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        resp = self.client.get(reverse('profile-me'))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['success'])
        self.assertEqual(resp.data['data']['username'], 'alex.rivera')
        self.assertEqual(resp.data['data']['email'], 'alex@vibecircle.app')
        self.assertIn('completeness', resp.data['data'])
        self.assertIn('joined_at', resp.data['data'])

    def test_public_profile_retrieval_and_unknown_username(self):
        resp = self.client.get(reverse('profile-public', kwargs={'username': 'maya.lin'}))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['data']['username'], 'maya.lin')
        self.assertNotIn('email', resp.data['data'])

        missing = self.client.get(reverse('profile-public', kwargs={'username': 'nobody.here'}))
        self.assertEqual(missing.status_code, status.HTTP_404_NOT_FOUND)

    def test_profile_update_and_duplicate_username_rejected(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        update_resp = self.client.patch(
            reverse('profile-me'),
            {
                'display_name': 'Alex R.',
                'username': 'alex.updated',
                'bio': 'Updated bio',
                'location': 'Tokyo, Japan',
                'website': 'https://vibecircle.app',
                'is_private': True,
            },
            format='json',
        )
        self.assertEqual(update_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(update_resp.data['data']['display_name'], 'Alex R.')
        self.assertEqual(update_resp.data['data']['username'], 'alex.updated')
        self.assertEqual(update_resp.data['data']['location'], 'Tokyo, Japan')
        self.assertEqual(update_resp.data['data']['website'], 'https://vibecircle.app')
        self.assertTrue(update_resp.data['data']['is_private'])

        dup_resp = self.client.patch(
            reverse('profile-me'),
            {'username': 'maya.lin'},
            format='json',
        )
        self.assertEqual(dup_resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_avatar_upload_invalid_file_and_removal(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                # Invalid file rejected
                bad_file = SimpleUploadedFile('evil.png', b'not-an-image', content_type='image/png')
                bad_resp = self.client.post(
                    reverse('profile-me-avatar'),
                    {'avatar': bad_file},
                    format='multipart',
                )
                self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

                # Valid upload succeeds
                good_resp = self.client.post(
                    reverse('profile-me-avatar'),
                    {'avatar': _make_test_image()},
                    format='multipart',
                )
                self.assertEqual(good_resp.status_code, status.HTTP_200_OK)
                self.assertTrue(good_resp.data['data']['avatar_url'].startswith('/media/avatars/'))

                # Removal clears avatar_url
                del_resp = self.client.delete(reverse('profile-me-avatar'))
                self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
                self.assertEqual(del_resp.data['data']['avatar_url'], '')

    def test_cover_upload_and_removal(self):
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                upload_resp = self.client.post(
                    reverse('profile-me-cover'),
                    {'cover': _make_test_image('cover.jpg', 'JPEG')},
                    format='multipart',
                )
                self.assertEqual(upload_resp.status_code, status.HTTP_200_OK)
                self.assertTrue(upload_resp.data['data']['cover_image_url'].startswith('/media/covers/'))

                del_resp = self.client.delete(reverse('profile-me-cover'))
                self.assertEqual(del_resp.status_code, status.HTTP_200_OK)
                self.assertEqual(del_resp.data['data']['cover_image_url'], '')

    def test_private_profile_visibility(self):
        self.other.profile.is_private = True
        self.other.profile.location = 'Seoul'
        self.other.profile.website = 'https://maya.art'
        self.other.profile.save()

        # Another user sees limited preview
        self.client.credentials(HTTP_AUTHORIZATION=self.auth_header)
        resp = self.client.get(reverse('profile-public', kwargs={'username': 'maya.lin'}))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['data']['is_private'])
        self.assertNotIn('bio', resp.data['data'])
        self.assertNotIn('location', resp.data['data'])
        self.assertNotIn('website', resp.data['data'])

        # Owner still sees full profile via public username route
        other_tokens = generate_jwt_tokens_for_user(self.other)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {other_tokens['access']}")
        owner_resp = self.client.get(reverse('profile-public', kwargs={'username': 'maya.lin'}))
        self.assertEqual(owner_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(owner_resp.data['data']['location'], 'Seoul')

    def test_inactive_account_profile_hidden_and_token_rejected(self):
        self.other.is_active = False
        self.other.save(update_fields=['is_active'])

        resp = self.client.get(reverse('profile-public', kwargs={'username': 'maya.lin'}))
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

        inactive_tokens = generate_jwt_tokens_for_user(self.other)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {inactive_tokens['access']}")
        me_resp = self.client.get(reverse('profile-me'))
        self.assertEqual(me_resp.status_code, status.HTTP_401_UNAUTHORIZED)
