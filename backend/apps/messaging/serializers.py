from django.contrib.auth import get_user_model
import base64
import binascii
import json

from rest_framework import serializers

from apps.messaging.models import (
    Conversation,
    ConversationMember,
    Message,
    MessageAttachment,
    MessageReaction,
    MessageRead,
    UserEncryptionKey,
)
from apps.messaging.selectors import compute_unread_count_for_member

User = get_user_model()


class ParticipantSerializer(serializers.ModelSerializer):
    """Lightweight user representation for conversation participants and message senders."""

    is_verified = serializers.SerializerMethodField()
    is_online = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'display_name', 'avatar_url', 'is_verified', 'is_online']

    def get_is_verified(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.is_verified)

    def get_is_online(self, obj) -> bool:
        profile = getattr(obj, 'profile', None)
        return bool(profile and profile.show_activity_status and profile.is_online)


class ConversationMemberSerializer(serializers.ModelSerializer):
    """Serializes a conversation participant and their role."""

    user = ParticipantSerializer(read_only=True)

    class Meta:
        model = ConversationMember
        fields = ['id', 'user', 'role', 'folder', 'is_muted', 'is_archived', 'last_read_at']


class MessageAttachmentSerializer(serializers.ModelSerializer):
    """Serializes message media/document attachment metadata."""

    class Meta:
        model = MessageAttachment
        fields = ['id', 'file_url', 'file_type', 'original_name', 'mime_type', 'file_size', 'duration_seconds']


class MessageReactionSerializer(serializers.ModelSerializer):
    """Serializes an emoji reaction on a message."""

    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = MessageReaction
        fields = ['id', 'user_id', 'username', 'emoji', 'created_at']


class MessageReadSerializer(serializers.ModelSerializer):
    """Serializes a per-user read receipt."""

    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = MessageRead
        fields = ['user_id', 'username', 'read_at']


class ReplyPreviewSerializer(serializers.ModelSerializer):
    """Compact preview of the replied-to message."""

    sender_username = serializers.CharField(source='sender.username', read_only=True)

    class Meta:
        model = Message
        fields = [
            'id',
            'sender_id',
            'sender_username',
            'content',
            'message_type',
            'is_encrypted',
            'encryption_iv',
            'is_deleted_for_everyone',
        ]


class MessageSerializer(serializers.ModelSerializer):
    """Serializes a message with sender, reply preview, attachments, reactions, and read receipts."""

    sender = ParticipantSerializer(read_only=True)
    reply_to = ReplyPreviewSerializer(read_only=True)
    attachments = MessageAttachmentSerializer(many=True, read_only=True)
    reactions = MessageReactionSerializer(many=True, read_only=True)
    reads = MessageReadSerializer(many=True, read_only=True)

    class Meta:
        model = Message
        fields = [
            'id',
            'conversation_id',
            'sender',
            'reply_to',
            'content',
            'message_type',
            'is_encrypted',
            'encryption_iv',
            'is_edited',
            'edited_at',
            'is_deleted_for_everyone',
            'deleted_at',
            'attachments',
            'reactions',
            'reads',
            'created_at',
            'updated_at',
        ]


class ConversationSerializer(serializers.ModelSerializer):
    """Serializes a conversation with members, current user's settings, and unread count."""

    members = ConversationMemberSerializer(many=True, read_only=True)
    unread_count = serializers.SerializerMethodField()
    folder = serializers.SerializerMethodField()
    is_archived = serializers.SerializerMethodField()
    is_muted = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = [
            'id',
            'type',
            'title',
            'avatar_url',
            'last_message_at',
            'last_message_preview',
            'unread_count',
            'folder',
            'is_archived',
            'is_muted',
            'members',
            'created_at',
            'updated_at',
        ]

    def _get_current_member(self, obj: Conversation) -> ConversationMember | None:
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        for m in obj.members.all():
            if m.user_id == request.user.id:
                return m
        return None

    def get_unread_count(self, obj: Conversation) -> int:
        member = self._get_current_member(obj)
        return compute_unread_count_for_member(member) if member else 0

    def get_folder(self, obj: Conversation) -> str:
        member = self._get_current_member(obj)
        return member.folder if member else ConversationMember.FOLDER_PRIMARY

    def get_is_archived(self, obj: Conversation) -> bool:
        member = self._get_current_member(obj)
        return bool(member and member.is_archived)

    def get_is_muted(self, obj: Conversation) -> bool:
        member = self._get_current_member(obj)
        return bool(member and member.is_muted)


class CreateConversationSerializer(serializers.Serializer):
    """Validates 1:1 or group conversation creation."""

    type = serializers.ChoiceField(choices=Conversation.TYPE_CHOICES, default=Conversation.TYPE_DIRECT)
    participant_ids = serializers.ListField(
        child=serializers.UUIDField(),
        min_length=1,
    )
    title = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    avatar_url = serializers.URLField(max_length=500, required=False, allow_blank=True, default='')


class UpdateConversationSerializer(serializers.Serializer):
    """Validates conversation settings & group metadata updates."""

    title = serializers.CharField(max_length=100, required=False, allow_blank=True)
    avatar_url = serializers.URLField(max_length=500, required=False, allow_blank=True)
    folder = serializers.ChoiceField(choices=ConversationMember.FOLDER_CHOICES, required=False)
    is_muted = serializers.BooleanField(required=False)
    is_archived = serializers.BooleanField(required=False)


class AddMembersSerializer(serializers.Serializer):
    """Validates adding participants to a group conversation."""

    user_ids = serializers.ListField(child=serializers.UUIDField(), min_length=1)


class SendMessageSerializer(serializers.Serializer):
    """Validates sending a text and/or attachment message."""

    content = serializers.CharField(max_length=5000, required=False, allow_blank=True, default='')
    reply_to = serializers.UUIDField(required=False, allow_null=True)
    client_msg_id = serializers.CharField(max_length=64, required=False, allow_blank=True, default='')
    is_encrypted = serializers.BooleanField(required=False, default=False)
    encryption_iv = serializers.CharField(max_length=64, required=False, allow_blank=True, default='')
    attachments = serializers.ListField(
        child=serializers.FileField(),
        required=False,
        max_length=10,
    )


class EditMessageSerializer(serializers.Serializer):
    """Validates editing an existing text message (plaintext or E2EE)."""

    content = serializers.CharField(max_length=5000)
    encryption_iv = serializers.CharField(max_length=64, required=False, allow_blank=True, default='')


class ToggleReactionSerializer(serializers.Serializer):
    """Validates toggling an emoji reaction on a message."""

    emoji = serializers.CharField(max_length=16)


def _decode_b64_bytes(value: str, field_name: str) -> bytes:
    try:
        return base64.b64decode(value.strip(), validate=True)
    except (binascii.Error, ValueError) as exc:
        raise serializers.ValidationError(f'{field_name} must be valid base64.') from exc


class UserEncryptionKeySerializer(serializers.ModelSerializer):
    """Serializes and validates the user's public key and password-wrapped private key backup."""

    confirm_key_reset = serializers.BooleanField(required=False, default=False, write_only=True)

    class Meta:
        model = UserEncryptionKey
        fields = [
            'public_key',
            'encrypted_private_key',
            'key_salt',
            'key_iv',
            'confirm_key_reset',
            'updated_at',
        ]
        read_only_fields = ['updated_at']

    def validate_public_key(self, value: str) -> str:
        try:
            jwk = json.loads(value)
        except (json.JSONDecodeError, TypeError) as exc:
            raise serializers.ValidationError('public_key must be valid JSON JWK.') from exc
        if not isinstance(jwk, dict):
            raise serializers.ValidationError('public_key must be a JSON object.')
        if 'd' in jwk:
            raise serializers.ValidationError('public_key must not contain private key material.')
        if jwk.get('kty') != 'EC' or jwk.get('crv') != 'P-256' or not jwk.get('x') or not jwk.get('y'):
            raise serializers.ValidationError('public_key must be an ECDH P-256 JWK.')
        return value

    def validate_encrypted_private_key(self, value: str) -> str:
        raw = _decode_b64_bytes(value, 'encrypted_private_key')
        if len(raw) < 32:
            raise serializers.ValidationError('encrypted_private_key is too short.')
        return value.strip()

    def validate_key_salt(self, value: str) -> str:
        raw = _decode_b64_bytes(value, 'key_salt')
        if len(raw) < 16:
            raise serializers.ValidationError('key_salt must be at least 16 bytes.')
        return value.strip()

    def validate_key_iv(self, value: str) -> str:
        raw = _decode_b64_bytes(value, 'key_iv')
        if len(raw) != 12:
            raise serializers.ValidationError('key_iv must be 12 bytes (96-bit AES-GCM IV).')
        return value.strip()


class UserPublicKeySerializer(serializers.ModelSerializer):
    """Exposes only a user's public ECDH key for peer-to-peer encryption."""

    user_id = serializers.UUIDField(source='user.id', read_only=True)

    class Meta:
        model = UserEncryptionKey
        fields = ['user_id', 'public_key']
