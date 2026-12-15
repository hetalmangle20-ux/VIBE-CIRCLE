import base64
import binascii
import logging
import os
from urllib.parse import urlparse

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import exceptions

from apps.core.storage import (
    ALLOWED_AUDIO_EXTENSIONS,
    ALLOWED_DOCUMENT_EXTENSIONS,
    ALLOWED_IMAGE_EXTENSIONS,
    ALLOWED_VIDEO_EXTENSIONS,
    build_media_upload_path,
    get_media_storage,
    validate_audio_file,
    validate_document_file,
    validate_image_file,
    validate_video_file,
)
from apps.messaging.models import (
    Conversation,
    ConversationMember,
    Message,
    MessageAttachment,
    MessageDeletion,
    MessageReaction,
    MessageRead,
)
from apps.social.selectors import is_blocked_between

User = get_user_model()
logger = logging.getLogger('vibe_circle')


def _build_direct_key(user_a_id, user_b_id) -> str:
    ids = sorted([str(user_a_id), str(user_b_id)])
    return f'{ids[0]}:{ids[1]}'


def _delete_local_file_if_managed(file_url: str) -> None:
    if not file_url:
        return
    media_prefix = settings.MEDIA_URL.rstrip('/') + '/'
    parsed_path = urlparse(file_url).path
    if not parsed_path.startswith(media_prefix):
        return
    relative_path = parsed_path[len(media_prefix):]
    storage = get_media_storage()
    if relative_path and storage.exists(relative_path):
        storage.delete(relative_path)


def _detect_and_validate_attachment(uploaded_file) -> str:
    """Detect attachment type by extension, validate content/size, and return file_type."""
    ext = os.path.splitext(uploaded_file.name)[1].lower()
    try:
        if ext in ALLOWED_IMAGE_EXTENSIONS:
            validate_image_file(uploaded_file)
            return MessageAttachment.TYPE_IMAGE
        if ext in ALLOWED_VIDEO_EXTENSIONS:
            validate_video_file(uploaded_file)
            return MessageAttachment.TYPE_VIDEO
        if ext in ALLOWED_AUDIO_EXTENSIONS:
            validate_audio_file(uploaded_file)
            return MessageAttachment.TYPE_AUDIO
        if ext in ALLOWED_DOCUMENT_EXTENSIONS:
            validate_document_file(uploaded_file)
            return MessageAttachment.TYPE_DOCUMENT
    except DjangoValidationError as exc:
        raise exceptions.ValidationError({'attachments': exc.messages}) from exc

    raise exceptions.ValidationError(
        {'attachments': [f'Unsupported attachment file extension "{ext}".']}
    )


@transaction.atomic
def get_or_create_direct_conversation(*, creator, target_user_id) -> tuple[Conversation, bool]:
    """Create or return an existing 1:1 direct conversation between creator and target_user."""
    if str(creator.id) == str(target_user_id):
        raise exceptions.ValidationError({'participant_ids': ['Cannot start a direct chat with yourself.']})

    target_user = User.objects.filter(id=target_user_id, is_active=True).first()
    if target_user is None:
        raise exceptions.ValidationError({'participant_ids': ['Target user not found or inactive.']})

    if is_blocked_between(creator, target_user):
        raise exceptions.PermissionDenied('Cannot start a conversation with this user.')

    direct_key = _build_direct_key(creator.id, target_user.id)
    existing = Conversation.objects.filter(direct_key=direct_key).first()
    if existing:
        return existing, False

    try:
        conversation = Conversation.objects.create(
            type=Conversation.TYPE_DIRECT,
            direct_key=direct_key,
            created_by=creator,
        )
    except IntegrityError:
        return Conversation.objects.get(direct_key=direct_key), False

    ConversationMember.objects.bulk_create(
        [
            ConversationMember(
                conversation=conversation,
                user=creator,
                role=ConversationMember.ROLE_MEMBER,
                folder=ConversationMember.FOLDER_PRIMARY,
            ),
            ConversationMember(
                conversation=conversation,
                user=target_user,
                role=ConversationMember.ROLE_MEMBER,
                folder=ConversationMember.FOLDER_PRIMARY,
            ),
        ]
    )
    return conversation, True


@transaction.atomic
def create_group_conversation(
    *,
    creator,
    participant_ids: list,
    title: str,
    avatar_url: str = '',
) -> Conversation:
    """Create a group conversation with creator as admin and active participants."""
    unique_ids = {str(uid) for uid in participant_ids if str(uid) != str(creator.id)}
    if not unique_ids:
        raise exceptions.ValidationError({'participant_ids': ['Select at least one other participant.']})

    users = list(User.objects.filter(id__in=unique_ids, is_active=True))
    if len(users) != len(unique_ids):
        raise exceptions.ValidationError({'participant_ids': ['One or more participants are invalid or inactive.']})

    conversation = Conversation.objects.create(
        type=Conversation.TYPE_GROUP,
        title=title.strip() or 'Group Chat',
        avatar_url=avatar_url.strip(),
        created_by=creator,
    )
    members = [
        ConversationMember(
            conversation=conversation,
            user=creator,
            role=ConversationMember.ROLE_ADMIN,
        )
    ] + [
        ConversationMember(
            conversation=conversation,
            user=u,
            role=ConversationMember.ROLE_MEMBER,
        )
        for u in users
    ]
    ConversationMember.objects.bulk_create(members)
    return conversation


@transaction.atomic
def update_conversation_settings(
    *,
    conversation: Conversation,
    member: ConversationMember,
    data: dict,
) -> Conversation:
    """Update member-specific inbox settings and (for group admins) group metadata."""
    group_fields = {'title', 'avatar_url'}
    if any(k in data for k in group_fields):
        if conversation.type != Conversation.TYPE_GROUP:
            raise exceptions.ValidationError({'detail': ['Only group conversations can update title or avatar.']})
        if member.role != ConversationMember.ROLE_ADMIN:
            raise exceptions.PermissionDenied('Only group admins can update group details.')
        changed = []
        for field in group_fields:
            if field in data:
                setattr(conversation, field, data[field].strip())
                changed.append(field)
        if changed:
            conversation.save(update_fields=[*changed, 'updated_at'])

    member_fields = {'folder', 'is_muted', 'is_archived'}
    member_changed = []
    for field in member_fields:
        if field in data:
            setattr(member, field, data[field])
            member_changed.append(field)
    if member_changed:
        member.save(update_fields=[*member_changed, 'updated_at'])

    return conversation


@transaction.atomic
def add_group_members(*, conversation: Conversation, actor_member: ConversationMember, user_ids: list) -> list[ConversationMember]:
    """Add active users to a group conversation (admin only)."""
    if conversation.type != Conversation.TYPE_GROUP:
        raise exceptions.ValidationError({'detail': ['Cannot add members to a direct conversation.']})
    if actor_member.role != ConversationMember.ROLE_ADMIN:
        raise exceptions.PermissionDenied('Only group admins can add participants.')

    users = list(User.objects.filter(id__in=user_ids, is_active=True))
    if len(users) != len(set(str(uid) for uid in user_ids)):
        raise exceptions.ValidationError({'user_ids': ['One or more users are invalid or inactive.']})

    existing_ids = set(
        ConversationMember.objects.filter(conversation=conversation).values_list('user_id', flat=True)
    )
    to_create = [
        ConversationMember(conversation=conversation, user=u, role=ConversationMember.ROLE_MEMBER)
        for u in users
        if u.id not in existing_ids
    ]
    return ConversationMember.objects.bulk_create(to_create)


@transaction.atomic
def remove_group_member(*, conversation: Conversation, actor_member: ConversationMember, target_user_id) -> None:
    """Remove a participant from a group conversation (admin or self-leave)."""
    if conversation.type != Conversation.TYPE_GROUP:
        raise exceptions.ValidationError({'detail': ['Cannot remove members from a direct conversation.']})

    is_self = str(actor_member.user_id) == str(target_user_id)
    if not is_self and actor_member.role != ConversationMember.ROLE_ADMIN:
        raise exceptions.PermissionDenied('Only group admins can remove other participants.')

    target = ConversationMember.objects.filter(conversation=conversation, user_id=target_user_id).first()
    if target is None:
        raise exceptions.NotFound('Participant not found in this conversation.')
    target.delete()


@transaction.atomic
def _validate_encrypted_payload(
    *,
    conversation: Conversation,
    cleaned_content: str,
    cleaned_iv: str,
    exclude_message_id=None,
) -> None:
    """Validate base64 ciphertext (v1 or v2: prefix), 12-byte IV, and per-conversation IV uniqueness."""
    if not cleaned_content:
        raise exceptions.ValidationError({'content': ['Encrypted message content is required.']})
    raw_b64 = cleaned_content[3:] if cleaned_content.startswith('v2:') else cleaned_content
    try:
        cipher_bytes = base64.b64decode(raw_b64, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise exceptions.ValidationError({'content': ['Encrypted content must be valid base64.']}) from exc
    if len(cipher_bytes) < 16:
        raise exceptions.ValidationError({'content': ['Encrypted content is too short to contain an auth tag.']})

    if not cleaned_iv:
        raise exceptions.ValidationError({'encryption_iv': ['encryption_iv is required for encrypted messages.']})
    try:
        iv_bytes = base64.b64decode(cleaned_iv, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise exceptions.ValidationError({'encryption_iv': ['encryption_iv must be valid base64.']}) from exc
    if len(iv_bytes) != 12:
        raise exceptions.ValidationError({'encryption_iv': ['encryption_iv must be 12 bytes (96-bit GCM IV).']})

    dup_qs = Message.objects.filter(
        conversation=conversation,
        is_encrypted=True,
        encryption_iv=cleaned_iv,
    )
    if exclude_message_id is not None:
        dup_qs = dup_qs.exclude(id=exclude_message_id)
    if dup_qs.exists():
        raise exceptions.ValidationError({'encryption_iv': ['Duplicate encryption_iv is not permitted.']})


def send_message(
    *,
    conversation: Conversation,
    sender,
    content: str = '',
    reply_to_id=None,
    attachments: list | None = None,
    client_msg_id: str = '',
    is_encrypted: bool = False,
    encryption_iv: str = '',
) -> Message:
    """Send a text and/or attachment message in a conversation."""
    from apps.moderation.enforcement import assert_user_can_message
    assert_user_can_message(sender)

    cleaned_content = content.strip()
    cleaned_iv = encryption_iv.strip() if is_encrypted else ''
    attachments = attachments or []

    if not cleaned_content and not attachments:
        raise exceptions.ValidationError({'content': ['Message content or at least one attachment is required.']})

    if is_encrypted:
        _validate_encrypted_payload(
            conversation=conversation,
            cleaned_content=cleaned_content,
            cleaned_iv=cleaned_iv,
        )

    if conversation.type == Conversation.TYPE_DIRECT:
        other_member = (
            ConversationMember.objects.select_related('user')
            .filter(conversation=conversation)
            .exclude(user=sender)
            .first()
        )
        if other_member and is_blocked_between(sender, other_member.user):
            raise exceptions.PermissionDenied('Cannot send messages to this user.')

    if client_msg_id:
        existing = Message.objects.filter(
            conversation=conversation,
            sender=sender,
            client_msg_id=client_msg_id,
        ).first()
        if existing:
            return existing

    reply_to = None
    if reply_to_id:
        reply_to = Message.objects.filter(id=reply_to_id, conversation=conversation).first()
        if reply_to is None:
            raise exceptions.ValidationError({'reply_to': ['Replied message not found in this conversation.']})

    validated_files = []
    for file_obj in attachments:
        file_type = _detect_and_validate_attachment(file_obj)
        validated_files.append((file_obj, file_type))

    msg_type = Message.TYPE_TEXT
    if validated_files:
        if all(ft == MessageAttachment.TYPE_AUDIO for _, ft in validated_files) and not cleaned_content:
            msg_type = Message.TYPE_VOICE
        else:
            msg_type = Message.TYPE_MEDIA

    message = Message.objects.create(
        conversation=conversation,
        sender=sender,
        reply_to=reply_to,
        content=cleaned_content,
        message_type=msg_type,
        client_msg_id=client_msg_id,
        is_encrypted=is_encrypted,
        encryption_iv=cleaned_iv,
    )

    storage = get_media_storage()
    attachment_objs = []
    for file_obj, file_type in validated_files:
        path = build_media_upload_path(f'messages/{file_type}', file_obj.name)
        saved_path = storage.save(path, file_obj)
        attachment_objs.append(
            MessageAttachment(
                message=message,
                file_url=storage.url(saved_path),
                file_type=file_type,
                original_name=file_obj.name[:255],
                mime_type=getattr(file_obj, 'content_type', '')[:100],
                file_size=file_obj.size,
            )
        )
    if attachment_objs:
        MessageAttachment.objects.bulk_create(attachment_objs)

    now = timezone.now()
    if is_encrypted:
        preview = 'Encrypted message'
    else:
        preview = cleaned_content[:250] if cleaned_content else f'[{msg_type.capitalize()} attachment]'
    conversation.last_message_at = now
    conversation.last_message_preview = preview
    conversation.save(update_fields=['last_message_at', 'last_message_preview', 'updated_at'])

    ConversationMember.objects.filter(conversation=conversation, user=sender).update(last_read_at=now)
    from apps.notifications.models import Notification
    from apps.notifications.services import notify_safe
    for member in ConversationMember.objects.select_related('user').filter(
        conversation=conversation,
        is_muted=False,
    ).exclude(user=sender):
        notify_safe(
            recipient=member.user,
            actor=sender,
            notification_type=Notification.TYPE_MESSAGE,
            target_type='conversation',
            target_id=conversation.id,
            text='sent you a message:',
            preview=preview[:120],
            target_path='/messages',
        )
    return message


@transaction.atomic
def edit_message(*, message: Message, actor, content: str, encryption_iv: str = '') -> Message:
    """Edit own non-deleted text message, enforcing fresh IVs on encrypted messages."""
    if message.sender_id != actor.id:
        raise exceptions.PermissionDenied('You can only edit your own messages.')
    if message.is_deleted_for_everyone:
        raise exceptions.ValidationError({'content': ['Cannot edit a deleted message.']})

    cleaned = content.strip()
    if not cleaned:
        raise exceptions.ValidationError({'content': ['Message content cannot be empty.']})

    update_fields = ['content', 'is_edited', 'edited_at', 'updated_at']
    if message.is_encrypted:
        cleaned_iv = encryption_iv.strip()
        if cleaned_iv == message.encryption_iv:
            raise exceptions.ValidationError(
                {'encryption_iv': ['Editing an encrypted message requires a fresh encryption_iv.']}
            )
        _validate_encrypted_payload(
            conversation=message.conversation,
            cleaned_content=cleaned,
            cleaned_iv=cleaned_iv,
            exclude_message_id=message.id,
        )
        message.encryption_iv = cleaned_iv
        update_fields.append('encryption_iv')

    message.content = cleaned
    message.is_edited = True
    message.edited_at = timezone.now()
    message.save(update_fields=update_fields)
    return message


@transaction.atomic
def delete_message(*, message: Message, actor, scope: str = 'me') -> None:
    """Delete a message either for the current user or for everyone (sender only)."""
    if scope == 'everyone':
        if message.sender_id != actor.id:
            raise exceptions.PermissionDenied('Only the sender can delete a message for everyone.')
        for att in message.attachments.all():
            _delete_local_file_if_managed(att.file_url)
        message.attachments.all().delete()
        message.is_deleted_for_everyone = True
        message.deleted_at = timezone.now()
        message.content = ''
        message.is_encrypted = False
        message.encryption_iv = ''
        message.save(
            update_fields=[
                'is_deleted_for_everyone',
                'deleted_at',
                'content',
                'is_encrypted',
                'encryption_iv',
                'updated_at',
            ]
        )
        return

    MessageDeletion.objects.get_or_create(message=message, user=actor)


@transaction.atomic
def add_or_toggle_reaction(*, message: Message, user, emoji: str) -> tuple[MessageReaction | None, bool]:
    """Toggle an emoji reaction on a message for the authenticated user."""
    if message.is_deleted_for_everyone:
        raise exceptions.ValidationError({'emoji': ['Cannot react to a deleted message.']})

    cleaned = emoji.strip()
    if not cleaned:
        raise exceptions.ValidationError({'emoji': ['Emoji is required.']})

    existing = MessageReaction.objects.filter(message=message, user=user, emoji=cleaned).first()
    if existing:
        existing.delete()
        return None, False

    reaction = MessageReaction.objects.create(message=message, user=user, emoji=cleaned)
    return reaction, True


@transaction.atomic
def mark_message_read(*, message: Message, user) -> MessageRead:
    """Record a read receipt for a specific message and advance the member read cursor."""
    read_obj, _ = MessageRead.objects.get_or_create(message=message, user=user)
    member = ConversationMember.objects.select_for_update().filter(
        conversation_id=message.conversation_id,
        user=user,
    ).first()
    if member and (member.last_read_at is None or member.last_read_at < message.created_at):
        member.last_read_at = message.created_at
        member.save(update_fields=['last_read_at', 'updated_at'])
    return read_obj


@transaction.atomic
def mark_conversation_read(*, conversation: Conversation, user) -> int:
    """Mark all unread messages in a conversation as read for the authenticated user."""
    now = timezone.now()
    member = ConversationMember.objects.select_for_update().filter(
        conversation=conversation,
        user=user,
    ).first()
    if member is None:
        raise exceptions.PermissionDenied('You are not a member of this conversation.')

    unread_messages = Message.objects.filter(
        conversation=conversation,
        is_deleted_for_everyone=False,
    ).exclude(sender=user)
    if member.last_read_at:
        unread_messages = unread_messages.filter(created_at__gt=member.last_read_at)

    existing_read_ids = set(
        MessageRead.objects.filter(user=user, message__in=unread_messages).values_list('message_id', flat=True)
    )
    new_reads = [
        MessageRead(message=msg, user=user)
        for msg in unread_messages
        if msg.id not in existing_read_ids
    ]
    if new_reads:
        MessageRead.objects.bulk_create(new_reads, ignore_conflicts=True)

    member.last_read_at = now
    member.save(update_fields=['last_read_at', 'updated_at'])
    return len(new_reads)
