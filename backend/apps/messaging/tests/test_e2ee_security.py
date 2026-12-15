import base64
import json
import os
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.messaging.models import Conversation, UserEncryptionKey
from apps.messaging.services import (
    create_group_conversation,
    get_or_create_direct_conversation,
    remove_group_member,
)
from apps.notifications.models import Notification

User = get_user_model()


def _valid_jwk(x_val: str = 'abc123', y_val: str = 'def456') -> str:
    return json.dumps({'kty': 'EC', 'crv': 'P-256', 'x': x_val, 'y': y_val})


def _b64(length: int) -> str:
    return base64.b64encode(os.urandom(length)).decode('ascii')


class E2EESecurityTests(APITestCase):
    """Automated security tests for E2EE key management and encrypted messaging."""

    def setUp(self):
        self.alice = User.objects.create_user(
            email='alice.e2ee@vibecircle.app',
            username='alice.e2ee',
            display_name='Alice',
            password='StrongPassword123!',
        )
        self.bob = User.objects.create_user(
            email='bob.e2ee@vibecircle.app',
            username='bob.e2ee',
            display_name='Bob',
            password='StrongPassword123!',
        )
        self.mallory = User.objects.create_user(
            email='mallory.e2ee@vibecircle.app',
            username='mallory.e2ee',
            display_name='Mallory',
            password='StrongPassword123!',
        )

    def test_unauthenticated_key_access_rejected(self):
        self.assertEqual(self.client.get(reverse('messaging-keys-me')).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(
            self.client.get(reverse('messaging-keys-user', args=[self.alice.id])).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_key_validation_rejects_private_material_and_invalid_iv_salt(self):
        self.client.force_authenticate(user=self.alice)
        url = reverse('messaging-keys-me')

        # Private key parameter 'd' must never be accepted in public_key
        bad_jwk = json.dumps({'kty': 'EC', 'crv': 'P-256', 'x': 'aaa', 'y': 'bbb', 'd': 'secret'})
        resp = self.client.put(
            url,
            {
                'public_key': bad_jwk,
                'encrypted_private_key': _b64(48),
                'key_salt': _b64(16),
                'key_iv': _b64(12),
            },
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Wrong IV length (not 12 bytes)
        resp_iv = self.client.put(
            url,
            {
                'public_key': _valid_jwk(),
                'encrypted_private_key': _b64(48),
                'key_salt': _b64(16),
                'key_iv': _b64(8),
            },
            format='json',
        )
        self.assertEqual(resp_iv.status_code, status.HTTP_400_BAD_REQUEST)

        # Short salt (< 16 bytes)
        resp_salt = self.client.put(
            url,
            {
                'public_key': _valid_jwk(),
                'encrypted_private_key': _b64(48),
                'key_salt': _b64(8),
                'key_iv': _b64(12),
            },
            format='json',
        )
        self.assertEqual(resp_salt.status_code, status.HTTP_400_BAD_REQUEST)

    def test_silent_public_key_replacement_blocked_while_rewrap_allowed(self):
        self.client.force_authenticate(user=self.alice)
        url = reverse('messaging-keys-me')
        pub_v1 = _valid_jwk('x1', 'y1')

        create_resp = self.client.put(
            url,
            {
                'public_key': pub_v1,
                'encrypted_private_key': _b64(48),
                'key_salt': _b64(16),
                'key_iv': _b64(12),
            },
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_200_OK)

        # Re-wrapping with the same public_key (password change) succeeds
        rewrap_resp = self.client.put(
            url,
            {
                'public_key': pub_v1,
                'encrypted_private_key': _b64(48),
                'key_salt': _b64(16),
                'key_iv': _b64(12),
            },
            format='json',
        )
        self.assertEqual(rewrap_resp.status_code, status.HTTP_200_OK)

        # Replacing public_key without confirm_key_reset=true is rejected
        replace_resp = self.client.put(
            url,
            {
                'public_key': _valid_jwk('x2', 'y2'),
                'encrypted_private_key': _b64(48),
                'key_salt': _b64(16),
                'key_iv': _b64(12),
            },
            format='json',
        )
        self.assertEqual(replace_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Explicit confirm_key_reset=true allows rotation
        confirmed_resp = self.client.put(
            url,
            {
                'public_key': _valid_jwk('x2', 'y2'),
                'encrypted_private_key': _b64(48),
                'key_salt': _b64(16),
                'key_iv': _b64(12),
                'confirm_key_reset': True,
            },
            format='json',
        )
        self.assertEqual(confirmed_resp.status_code, status.HTTP_200_OK)

    def test_user_cannot_modify_another_users_key_via_public_endpoint(self):
        UserEncryptionKey.objects.create(
            user=self.bob,
            public_key=_valid_jwk('bobx', 'boby'),
            encrypted_private_key=_b64(48),
            key_salt=_b64(16),
            key_iv=_b64(12),
        )
        self.client.force_authenticate(user=self.mallory)
        pub_url = reverse('messaging-keys-user', args=[self.bob.id])

        # Public endpoint returns only public_key, never private bundle
        get_resp = self.client.get(pub_url)
        self.assertEqual(get_resp.status_code, status.HTTP_200_OK)
        self.assertIn('public_key', get_resp.data['data'])
        self.assertNotIn('encrypted_private_key', get_resp.data['data'])

        # PUT/POST on another user's public key endpoint is not allowed
        put_resp = self.client.put(pub_url, {'public_key': _valid_jwk('bad', 'bad')}, format='json')
        self.assertEqual(put_resp.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_encrypted_message_iv_validation_duplicate_prevention_and_preview_redaction(self):
        conv, _ = get_or_create_direct_conversation(creator=self.alice, target_user_id=self.bob.id)
        msg_url = reverse('messaging-conversation-messages', args=[conv.id])
        self.client.force_authenticate(user=self.alice)

        # Missing IV rejected
        no_iv = self.client.post(
            msg_url,
            {'content': _b64(32), 'is_encrypted': True, 'encryption_iv': ''},
            format='json',
        )
        self.assertEqual(no_iv.status_code, status.HTTP_400_BAD_REQUEST)

        # Malformed / wrong-length IV rejected
        bad_iv = self.client.post(
            msg_url,
            {'content': _b64(32), 'is_encrypted': True, 'encryption_iv': _b64(8)},
            format='json',
        )
        self.assertEqual(bad_iv.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid encrypted message succeeds and redacts preview/notification
        iv = _b64(12)
        cipher = _b64(32)
        ok_resp = self.client.post(
            msg_url,
            {'content': cipher, 'is_encrypted': True, 'encryption_iv': iv},
            format='json',
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_201_CREATED)
        conv.refresh_from_db()
        self.assertEqual(conv.last_message_preview, 'Encrypted message')
        notif = Notification.objects.filter(recipient=self.bob, notification_type=Notification.TYPE_MESSAGE).first()
        self.assertIsNotNone(notif)
        self.assertEqual(notif.preview, 'Encrypted message')

        # Duplicate IV reuse in the same conversation rejected
        dup_iv = self.client.post(
            msg_url,
            {'content': _b64(32), 'is_encrypted': True, 'encryption_iv': iv},
            format='json',
        )
        self.assertEqual(dup_iv.status_code, status.HTTP_400_BAD_REQUEST)

        # Encrypted ciphertext is excluded from server-side search
        self.client.force_authenticate(user=self.bob)
        search_resp = self.client.get(reverse('messaging-message-search'), {'q': cipher[:6]})
        self.assertEqual(search_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(search_resp.data['data']['results']), 0)

        # Editing an encrypted message requires a fresh unique IV and preserves is_encrypted=True
        self.client.force_authenticate(user=self.alice)
        msg_id = ok_resp.data['data']['id']
        detail_url = reverse('messaging-message-detail', args=[msg_id])
        bad_edit = self.client.patch(detail_url, {'content': _b64(32), 'encryption_iv': iv}, format='json')
        self.assertEqual(bad_edit.status_code, status.HTTP_400_BAD_REQUEST)

        fresh_iv = _b64(12)
        ok_edit = self.client.patch(
            detail_url,
            {'content': f'v2:{_b64(32)}', 'encryption_iv': fresh_iv},
            format='json',
        )
        self.assertEqual(ok_edit.status_code, status.HTTP_200_OK)
        self.assertTrue(ok_edit.data['data']['is_encrypted'])
        self.assertEqual(ok_edit.data['data']['encryption_iv'], fresh_iv)

    def test_cross_user_and_removed_member_access_blocked(self):
        conv = create_group_conversation(
            creator=self.alice,
            participant_ids=[self.bob.id, self.mallory.id],
            title='Security Group',
        )
        msg_url = reverse('messaging-conversation-messages', args=[conv.id])

        # Remove Mallory
        alice_member = conv.members.get(user=self.alice)
        remove_group_member(conversation=conv, actor_member=alice_member, target_user_id=self.mallory.id)

        self.client.force_authenticate(user=self.mallory)
        self.assertEqual(self.client.get(msg_url).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(msg_url, {'content': 'intrusion'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
