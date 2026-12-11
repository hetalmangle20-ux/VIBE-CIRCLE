from datetime import timedelta
from unittest.mock import patch

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import EmailVerificationToken, PasswordResetToken, User
from apps.accounts.selectors import hash_token


class AccountsAPITests(APITestCase):
    """End-to-end API tests against MySQL for accounts and JWT authentication."""

    def setUp(self):
        self.password = 'StrongPass123!'
        self.user = User.objects.create_user(
            email='alex@vibecircle.app',
            username='alex.rivera',
            display_name='Alex Rivera',
            password=self.password,
        )

    def test_register_success_and_duplicate_checks(self):
        url = reverse('auth-register')
        payload = {
            'display_name': 'Maya Lin',
            'username': 'maya.lin',
            'email': 'maya@vibecircle.app',
            'password': 'StrongPassword123!',
        }
        response = self.client.post(url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data['success'])
        self.assertIn('access', response.data['data']['tokens'])
        self.assertIn('refresh', response.data['data']['tokens'])
        self.assertEqual(response.data['data']['user']['username'], 'maya.lin')
        self.assertEqual(EmailVerificationToken.objects.filter(user__email='maya@vibecircle.app').count(), 1)

        # Duplicate email
        dup_email = self.client.post(
            url,
            {**payload, 'username': 'maya.two'},
            format='json',
        )
        self.assertEqual(dup_email.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(dup_email.data['success'])

        # Duplicate username
        dup_username = self.client.post(
            url,
            {**payload, 'email': 'maya2@vibecircle.app'},
            format='json',
        )
        self.assertEqual(dup_username.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(dup_username.data['success'])

    def test_login_valid_and_invalid_credentials(self):
        url = reverse('auth-login')
        ok_resp = self.client.post(
            url,
            {'email': 'alex@vibecircle.app', 'password': self.password},
            format='json',
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(ok_resp.data['success'])
        self.assertIn('access', ok_resp.data['data']['tokens'])

        bad_resp = self.client.post(
            url,
            {'email': 'alex@vibecircle.app', 'password': 'WrongPassword123!'},
            format='json',
        )
        self.assertEqual(bad_resp.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertFalse(bad_resp.data['success'])

    def test_token_refresh_rotation_and_blacklist(self):
        login_resp = self.client.post(
            reverse('auth-login'),
            {'email': 'alex@vibecircle.app', 'password': self.password},
            format='json',
        )
        refresh_token = login_resp.data['data']['tokens']['refresh']

        refresh_url = reverse('auth-token-refresh')
        refresh_resp = self.client.post(refresh_url, {'refresh': refresh_token}, format='json')
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_resp.data['data'])
        self.assertIn('refresh', refresh_resp.data['data'])

        # Reusing rotated refresh token must fail
        reuse_resp = self.client.post(refresh_url, {'refresh': refresh_token}, format='json')
        self.assertEqual(reuse_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_blacklists_refresh_token(self):
        login_resp = self.client.post(
            reverse('auth-login'),
            {'email': 'alex@vibecircle.app', 'password': self.password},
            format='json',
        )
        access = login_resp.data['data']['tokens']['access']
        refresh = login_resp.data['data']['tokens']['refresh']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')
        logout_resp = self.client.post(reverse('auth-logout'), {'refresh': refresh}, format='json')
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

        # Blacklisted refresh token cannot be refreshed
        refresh_resp = self.client.post(reverse('auth-token-refresh'), {'refresh': refresh}, format='json')
        self.assertEqual(refresh_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_email_verification_flow(self):
        raw_token = 'raw-verify-token-123'
        EmailVerificationToken.objects.create(
            user=self.user,
            token_hash=hash_token(raw_token),
            expires_at=timezone.now() + timedelta(hours=1),
        )

        verify_url = reverse('auth-verify-email')
        resp = self.client.post(verify_url, {'token': raw_token}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.is_email_verified)

        # Reusing token must fail
        reuse_resp = self.client.post(verify_url, {'token': raw_token}, format='json')
        self.assertEqual(reuse_resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_forgot_and_reset_password_flow(self):
        with patch('apps.accounts.services.secrets.token_urlsafe', return_value='fixed-reset-token'):
            forgot_resp = self.client.post(
                reverse('auth-forgot-password'),
                {'email': 'alex@vibecircle.app'},
                format='json',
            )
        self.assertEqual(forgot_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(PasswordResetToken.objects.filter(user=self.user, is_used=False).count(), 1)

        reset_resp = self.client.post(
            reverse('auth-reset-password'),
            {
                'token': 'fixed-reset-token',
                'new_password': 'NewStrongPassword123!',
                'confirm_password': 'NewStrongPassword123!',
            },
            format='json',
        )
        self.assertEqual(reset_resp.status_code, status.HTTP_200_OK)

        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('NewStrongPassword123!'))

    def test_change_password_and_me_update(self):
        login_resp = self.client.post(
            reverse('auth-login'),
            {'email': 'alex@vibecircle.app', 'password': self.password},
            format='json',
        )
        access = login_resp.data['data']['tokens']['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')

        # Update /me/
        patch_resp = self.client.patch(
            reverse('auth-me'),
            {'display_name': 'Alex R.', 'bio': 'Digital creator'},
            format='json',
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data['data']['display_name'], 'Alex R.')

        # Wrong current password
        bad_pwd = self.client.post(
            reverse('auth-change-password'),
            {
                'current_password': 'WrongPassword!',
                'new_password': 'AnotherStrongPass123!',
                'confirm_password': 'AnotherStrongPass123!',
            },
            format='json',
        )
        self.assertEqual(bad_pwd.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid password change
        ok_pwd = self.client.post(
            reverse('auth-change-password'),
            {
                'current_password': self.password,
                'new_password': 'AnotherStrongPass123!',
                'confirm_password': 'AnotherStrongPass123!',
            },
            format='json',
        )
        self.assertEqual(ok_pwd.status_code, status.HTTP_200_OK)

    def test_deactivate_and_reactivate_account(self):
        login_resp = self.client.post(
            reverse('auth-login'),
            {'email': 'alex@vibecircle.app', 'password': self.password},
            format='json',
        )
        access = login_resp.data['data']['tokens']['access']
        refresh = login_resp.data['data']['tokens']['refresh']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access}')

        deact_resp = self.client.post(
            reverse('auth-deactivate'),
            {'refresh': refresh},
            format='json',
        )
        self.assertEqual(deact_resp.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_active)

        # Deactivated user cannot log in
        self.client.credentials()
        blocked_login = self.client.post(
            reverse('auth-login'),
            {'email': 'alex@vibecircle.app', 'password': self.password},
            format='json',
        )
        self.assertEqual(blocked_login.status_code, status.HTTP_401_UNAUTHORIZED)

        # Reactivate restores access
        react_resp = self.client.post(
            reverse('auth-reactivate'),
            {'email': 'alex@vibecircle.app', 'password': self.password},
            format='json',
        )
        self.assertEqual(react_resp.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.is_active)
