from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.messaging.models import (
    Conversation,
    ConversationMember,
    Message,
    MessageReaction,
    MessageRead,
)

User = get_user_model()


class MessagingModelTests(TestCase):
    """Database constraint tests for messaging models on MySQL."""

    def setUp(self):
        self.u1 = User.objects.create_user(
            email='u1@vibecircle.app',
            username='userone',
            display_name='User One',
            password='StrongPassword123!',
        )
        self.u2 = User.objects.create_user(
            email='u2@vibecircle.app',
            username='usertwo',
            display_name='User Two',
            password='StrongPassword123!',
        )

    def test_duplicate_direct_key_and_member_constraints(self):
        conv = Conversation.objects.create(
            type=Conversation.TYPE_DIRECT,
            direct_key='a:b',
            created_by=self.u1,
        )
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Conversation.objects.create(
                    type=Conversation.TYPE_DIRECT,
                    direct_key='a:b',
                    created_by=self.u2,
                )

        ConversationMember.objects.create(conversation=conv, user=self.u1)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                ConversationMember.objects.create(conversation=conv, user=self.u1)

    def test_duplicate_read_and_reaction_constraints(self):
        conv = Conversation.objects.create(type=Conversation.TYPE_GROUP, title='Test', created_by=self.u1)
        msg = Message.objects.create(conversation=conv, sender=self.u1, content='Hello')

        MessageRead.objects.create(message=msg, user=self.u2)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                MessageRead.objects.create(message=msg, user=self.u2)

        MessageReaction.objects.create(message=msg, user=self.u2, emoji='🔥')
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                MessageReaction.objects.create(message=msg, user=self.u2, emoji='🔥')
