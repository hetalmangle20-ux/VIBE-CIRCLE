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


def _make_image(name: str = 'pic.png') -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new('RGB', (20, 20), color='blue').save(buf, format='PNG')
    return SimpleUploadedFile(name, buf.getvalue(), content_type='image/png')


class MessagingAPITests(APITestCase):
    """End-to-end REST API tests for messaging against MySQL."""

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

    def test_direct_conversation_creation_and_duplicate_prevention(self):
        self._auth(self.alex_token)
        url = reverse('messaging-conversations')

        resp1 = self.client.post(
            url,
            {'type': 'direct', 'participant_ids': [str(self.maya.id)]},
            format='json',
        )
        self.assertEqual(resp1.status_code, status.HTTP_201_CREATED)
        conv_id = resp1.data['data']['id']

        # Creating again with Maya returns existing conversation (200)
        resp2 = self.client.post(
            url,
            {'type': 'direct', 'participant_ids': [str(self.maya.id)]},
            format='json',
        )
        self.assertEqual(resp2.status_code, status.HTTP_200_OK)
        self.assertEqual(resp2.data['data']['id'], conv_id)

        # Maya creating with Alex also returns the same conversation
        self._auth(self.maya_token)
        resp3 = self.client.post(
            url,
            {'type': 'direct', 'participant_ids': [str(self.alex.id)]},
            format='json',
        )
        self.assertEqual(resp3.status_code, status.HTTP_200_OK)
        self.assertEqual(resp3.data['data']['id'], conv_id)

    def test_group_conversation_member_management_and_settings(self):
        self._auth(self.alex_token)
        create_resp = self.client.post(
            reverse('messaging-conversations'),
            {
                'type': 'group',
                'title': 'Design Squad',
                'participant_ids': [str(self.maya.id)],
            },
            format='json',
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        conv_id = create_resp.data['data']['id']

        # Admin adds Kai
        add_resp = self.client.post(
            reverse('messaging-conversation-members', kwargs={'conversation_id': conv_id}),
            {'user_ids': [str(self.kai.id)]},
            format='json',
        )
        self.assertEqual(add_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(add_resp.data['data']), 1)

        # Admin updates title and folder
        patch_resp = self.client.patch(
            reverse('messaging-conversation-detail', kwargs={'conversation_id': conv_id}),
            {'title': 'Shader Lab', 'folder': 'general'},
            format='json',
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data['data']['title'], 'Shader Lab')
        self.assertEqual(patch_resp.data['data']['folder'], 'general')

        # Admin removes Kai
        del_resp = self.client.delete(
            reverse(
                'messaging-conversation-member-remove',
                kwargs={'conversation_id': conv_id, 'user_id': self.kai.id},
            )
        )
        self.assertEqual(del_resp.status_code, status.HTTP_200_OK)

        # Removed user can no longer access conversation
        self._auth(self.kai_token)
        denied = self.client.get(
            reverse('messaging-conversation-detail', kwargs={'conversation_id': conv_id})
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

    def test_messaging_pagination_replies_edit_delete_reactions_and_reads(self):
        self._auth(self.alex_token)
        conv_resp = self.client.post(
            reverse('messaging-conversations'),
            {'type': 'direct', 'participant_ids': [str(self.maya.id)]},
            format='json',
        )
        conv_id = conv_resp.data['data']['id']
        msgs_url = reverse('messaging-conversation-messages', kwargs={'conversation_id': conv_id})

        # Send 3 messages (with idempotency check)
        m1 = self.client.post(
            msgs_url,
            {'content': 'First message', 'client_msg_id': 'key-1'},
            format='json',
        )
        self.assertEqual(m1.status_code, status.HTTP_201_CREATED)
        m1_dup = self.client.post(
            msgs_url,
            {'content': 'First message', 'client_msg_id': 'key-1'},
            format='json',
        )
        self.assertEqual(m1_dup.data['data']['id'], m1.data['data']['id'])

        m2 = self.client.post(
            msgs_url,
            {'content': 'Reply message', 'reply_to': m1.data['data']['id']},
            format='json',
        )
        self.assertEqual(m2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(m2.data['data']['reply_to']['id'], m1.data['data']['id'])

        # Pagination
        page1 = self.client.get(f'{msgs_url}?page_size=1')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page1.data['data']['results']), 1)
        self.assertEqual(page1.data['data']['pagination']['count'], 2)

        # Edit own message
        edit_resp = self.client.patch(
            reverse('messaging-message-detail', kwargs={'message_id': m1.data['data']['id']}),
            {'content': 'Edited first message'},
            format='json',
        )
        self.assertEqual(edit_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(edit_resp.data['data']['is_edited'])

        # Maya checks unread count, reacts, and marks conversation read
        self._auth(self.maya_token)
        unread_before = self.client.get(reverse('messaging-unread-count'))
        self.assertEqual(unread_before.data['data']['unread_count'], 2)

        react_resp = self.client.post(
            reverse('messaging-message-reactions', kwargs={'message_id': m1.data['data']['id']}),
            {'emoji': '🔥'},
            format='json',
        )
        self.assertEqual(react_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(react_resp.data['data']['added'])

        # Toggle reaction off
        react_off = self.client.post(
            reverse('messaging-message-reactions', kwargs={'message_id': m1.data['data']['id']}),
            {'emoji': '🔥'},
            format='json',
        )
        self.assertFalse(react_off.data['data']['added'])

        # Search messages
        search_resp = self.client.get(f"{reverse('messaging-message-search')}?q=Edited")
        self.assertEqual(search_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(search_resp.data['data']['pagination']['count'], 1)

        # Mark conversation read
        read_resp = self.client.post(
            reverse('messaging-conversation-read', kwargs={'conversation_id': conv_id})
        )
        self.assertEqual(read_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(read_resp.data['data']['marked_read'], 2)

        unread_after = self.client.get(reverse('messaging-unread-count'))
        self.assertEqual(unread_after.data['data']['unread_count'], 0)

        # Delete for me (Maya) vs Delete for everyone (Alex)
        self.client.delete(
            f"{reverse('messaging-message-detail', kwargs={'message_id': m2.data['data']['id']})}?scope=me"
        )
        maya_msgs = self.client.get(msgs_url)
        self.assertEqual(maya_msgs.data['data']['pagination']['count'], 1)

        self._auth(self.alex_token)
        alex_del = self.client.delete(
            f"{reverse('messaging-message-detail', kwargs={'message_id': m1.data['data']['id']})}?scope=everyone"
        )
        self.assertEqual(alex_del.status_code, status.HTTP_200_OK)

    def test_attachment_validation_and_upload(self):
        self._auth(self.alex_token)
        conv_resp = self.client.post(
            reverse('messaging-conversations'),
            {'type': 'direct', 'participant_ids': [str(self.maya.id)]},
            format='json',
        )
        msgs_url = reverse(
            'messaging-conversation-messages',
            kwargs={'conversation_id': conv_resp.data['data']['id']},
        )

        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                bad = SimpleUploadedFile('malware.png', b'not-real-png', content_type='image/png')
                bad_resp = self.client.post(
                    msgs_url,
                    {'attachments': [bad]},
                    format='multipart',
                )
                self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

                good_resp = self.client.post(
                    msgs_url,
                    {'content': 'Look at this', 'attachments': [_make_image()]},
                    format='multipart',
                )
                self.assertEqual(good_resp.status_code, status.HTTP_201_CREATED)
                self.assertEqual(len(good_resp.data['data']['attachments']), 1)
                self.assertEqual(good_resp.data['data']['attachments'][0]['file_type'], 'image')
