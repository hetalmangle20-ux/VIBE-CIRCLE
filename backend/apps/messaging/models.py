from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class Conversation(BaseModel):
    """Represents a 1:1 direct or multi-user group conversation."""

    TYPE_DIRECT = 'direct'
    TYPE_GROUP = 'group'
    TYPE_CHOICES = [
        (TYPE_DIRECT, 'Direct'),
        (TYPE_GROUP, 'Group'),
    ]

    type = models.CharField(
        max_length=10,
        choices=TYPE_CHOICES,
        default=TYPE_DIRECT,
        db_index=True,
    )
    direct_key = models.CharField(
        max_length=80,
        unique=True,
        null=True,
        blank=True,
        help_text='Deterministic sorted pair key for 1:1 conversations to prevent duplicates.',
    )
    title = models.CharField(max_length=100, blank=True, default='')
    avatar_url = models.CharField(max_length=500, blank=True, default='')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_conversations',
    )
    last_message_at = models.DateTimeField(null=True, blank=True, db_index=True)
    last_message_preview = models.CharField(max_length=255, blank=True, default='')

    class Meta:
        db_table = 'messaging_conversation'
        ordering = ['-last_message_at', '-created_at']

    def __str__(self) -> str:
        return f'Conversation({self.type}, id={self.id})'


class ConversationMember(BaseModel):
    """Tracks membership, role, folder, and read cursor for a user in a conversation."""

    ROLE_ADMIN = 'admin'
    ROLE_MEMBER = 'member'
    ROLE_CHOICES = [
        (ROLE_ADMIN, 'Admin'),
        (ROLE_MEMBER, 'Member'),
    ]

    FOLDER_PRIMARY = 'primary'
    FOLDER_GENERAL = 'general'
    FOLDER_REQUESTS = 'requests'
    FOLDER_CHOICES = [
        (FOLDER_PRIMARY, 'Primary'),
        (FOLDER_GENERAL, 'General'),
        (FOLDER_REQUESTS, 'Requests'),
    ]

    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name='members',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='conversation_memberships',
    )
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default=ROLE_MEMBER)
    folder = models.CharField(
        max_length=15,
        choices=FOLDER_CHOICES,
        default=FOLDER_PRIMARY,
        db_index=True,
    )
    is_muted = models.BooleanField(default=False)
    is_archived = models.BooleanField(default=False, db_index=True)
    last_read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'messaging_conversation_member'
        constraints = [
            models.UniqueConstraint(
                fields=['conversation', 'user'],
                name='uq_conv_member_conv_user',
            ),
        ]
        indexes = [
            models.Index(fields=['user', 'is_archived', 'folder'], name='idx_conv_member_inbox'),
        ]

    def __str__(self) -> str:
        return f'Member(conv={self.conversation_id}, user={self.user_id}, role={self.role})'


class Message(BaseModel):
    """Represents a message sent inside a conversation."""

    TYPE_TEXT = 'text'
    TYPE_MEDIA = 'media'
    TYPE_VOICE = 'voice'
    TYPE_SYSTEM = 'system'
    TYPE_CHOICES = [
        (TYPE_TEXT, 'Text'),
        (TYPE_MEDIA, 'Media'),
        (TYPE_VOICE, 'Voice'),
        (TYPE_SYSTEM, 'System'),
    ]

    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name='messages',
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_messages',
    )
    reply_to = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='replies',
    )
    content = models.TextField(blank=True, default='')
    message_type = models.CharField(max_length=12, choices=TYPE_CHOICES, default=TYPE_TEXT)
    client_msg_id = models.CharField(max_length=64, blank=True, default='', db_index=True)
    is_encrypted = models.BooleanField(default=False)
    encryption_iv = models.CharField(max_length=64, blank=True, default='')

    is_edited = models.BooleanField(default=False)
    edited_at = models.DateTimeField(null=True, blank=True)
    is_deleted_for_everyone = models.BooleanField(default=False)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'messaging_message'
        ordering = ['created_at']
        indexes = [
            models.Index(fields=['conversation', 'created_at'], name='idx_msg_conv_created'),
        ]

    def __str__(self) -> str:
        return f'Message({self.id}, conv={self.conversation_id})'


class MessageAttachment(BaseModel):
    """Stores metadata and storage reference for a message attachment."""

    TYPE_IMAGE = 'image'
    TYPE_VIDEO = 'video'
    TYPE_AUDIO = 'audio'
    TYPE_DOCUMENT = 'document'
    TYPE_CHOICES = [
        (TYPE_IMAGE, 'Image'),
        (TYPE_VIDEO, 'Video'),
        (TYPE_AUDIO, 'Audio'),
        (TYPE_DOCUMENT, 'Document'),
    ]

    message = models.ForeignKey(
        Message,
        on_delete=models.CASCADE,
        related_name='attachments',
    )
    file_url = models.CharField(max_length=500)
    file_type = models.CharField(max_length=12, choices=TYPE_CHOICES)
    original_name = models.CharField(max_length=255, blank=True, default='')
    mime_type = models.CharField(max_length=100, blank=True, default='')
    file_size = models.PositiveBigIntegerField(default=0)
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        db_table = 'messaging_message_attachment'
        ordering = ['created_at']

    def __str__(self) -> str:
        return f'Attachment({self.file_type}, msg={self.message_id})'


class MessageRead(BaseModel):
    """Tracks per-participant read receipts on messages."""

    message = models.ForeignKey(
        Message,
        on_delete=models.CASCADE,
        related_name='reads',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='message_reads',
    )
    read_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'messaging_message_read'
        constraints = [
            models.UniqueConstraint(
                fields=['message', 'user'],
                name='uq_msg_read_msg_user',
            ),
        ]

    def __str__(self) -> str:
        return f'MessageRead(msg={self.message_id}, user={self.user_id})'


class MessageReaction(BaseModel):
    """Tracks emoji reactions on messages."""

    message = models.ForeignKey(
        Message,
        on_delete=models.CASCADE,
        related_name='reactions',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='message_reactions',
    )
    emoji = models.CharField(max_length=16)

    class Meta:
        db_table = 'messaging_message_reaction'
        constraints = [
            models.UniqueConstraint(
                fields=['message', 'user', 'emoji'],
                name='uq_msg_react_msg_user_emoji',
            ),
        ]

    def __str__(self) -> str:
        return f'Reaction({self.emoji}, msg={self.message_id}, user={self.user_id})'


class MessageDeletion(BaseModel):
    """Tracks per-user 'delete for me' visibility exclusions."""

    message = models.ForeignKey(
        Message,
        on_delete=models.CASCADE,
        related_name='deletions',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='message_deletions',
    )
    deleted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'messaging_message_deletion'
        constraints = [
            models.UniqueConstraint(
                fields=['message', 'user'],
                name='uq_msg_del_msg_user',
            ),
        ]

    def __str__(self) -> str:
        return f'MessageDeletion(msg={self.message_id}, user={self.user_id})'


class UserEncryptionKey(BaseModel):
    """Stores a user's public ECDH key and password-wrapped private key for E2EE messaging."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='encryption_key',
    )
    public_key = models.TextField()
    encrypted_private_key = models.TextField()
    key_salt = models.CharField(max_length=64)
    key_iv = models.CharField(max_length=64)

    class Meta:
        db_table = 'messaging_user_encryption_key'

    def __str__(self) -> str:
        return f'UserEncryptionKey(user={self.user_id})'
