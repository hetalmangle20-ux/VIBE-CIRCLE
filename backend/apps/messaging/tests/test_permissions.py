from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.services import generate_jwt_tokens_for_user

User = get_user_model()


class MessagingPermissionTests(APITestCase):
    """Security & authorization tests for messaging endpoints."""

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
        self.intruder = User.objects.create_user(
            email='intruder@vibecircle.app',
            username='intruder',
            display_name='Intruder',
            password='StrongPassword123!',
        )
        self.alex_token = generate_jwt_tokens_for_user(self.alex)['access']
        self.maya_token = generate_jwt_tokens_for_user(self.maya)['access']
        self.intruder_token = generate_jwt_tokens_for_user(self.intruder)['access']

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.alex_token}')
        conv_resp = self.client.post(
            reverse('messaging-conversations'),
            {'type': 'group', 'title': 'Private Group', 'participant_ids': [str(self.maya.id)]},
            format='json',
        )
        self.conv_id = conv_resp.data['data']['id']
        msg_resp = self.client.post(
            reverse('messaging-conversation-messages', kwargs={'conversation_id': self.conv_id}),
            {'content': 'Secret message'},
            format='json',
        )
        self.msg_id = msg_resp.data['data']['id']

    def test_unauthenticated_requests_rejected(self):
        self.client.credentials()
        resp = self.client.get(reverse('messaging-conversations'))
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_non_member_cannot_access_conversation_or_messages(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.intruder_token}')
        endpoints = [
            ('get', reverse('messaging-conversation-detail', kwargs={'conversation_id': self.conv_id})),
            ('get', reverse('messaging-conversation-messages', kwargs={'conversation_id': self.conv_id})),
            ('post', reverse('messaging-conversation-messages', kwargs={'conversation_id': self.conv_id})),
            ('post', reverse('messaging-conversation-read', kwargs={'conversation_id': self.conv_id})),
            ('patch', reverse('messaging-message-detail', kwargs={'message_id': self.msg_id})),
            ('delete', reverse('messaging-message-detail', kwargs={'message_id': self.msg_id})),
            ('post', reverse('messaging-message-reactions', kwargs={'message_id': self.msg_id})),
            ('post', reverse('messaging-message-read', kwargs={'message_id': self.msg_id})),
        ]
        for method, url in endpoints:
            resp = getattr(self.client, method)(url, {'content': 'hack', 'emoji': '👍'}, format='json')
            self.assertEqual(
                resp.status_code,
                status.HTTP_403_FORBIDDEN,
                f'Expected 403 for non-member {method.upper()} {url}',
            )

    def test_non_sender_cannot_edit_or_delete_for_everyone(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.maya_token}')
        edit_resp = self.client.patch(
            reverse('messaging-message-detail', kwargs={'message_id': self.msg_id}),
            {'content': 'Tampered'},
            format='json',
        )
        self.assertEqual(edit_resp.status_code, status.HTTP_403_FORBIDDEN)

        del_resp = self.client.delete(
            f"{reverse('messaging-message-detail', kwargs={'message_id': self.msg_id})}?scope=everyone"
        )
        self.assertEqual(del_resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_non_admin_cannot_add_group_members(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.maya_token}')
        resp = self.client.post(
            reverse('messaging-conversation-members', kwargs={'conversation_id': self.conv_id}),
            {'user_ids': [str(self.intruder.id)]},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)
