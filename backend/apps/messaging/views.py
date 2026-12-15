from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.core.pagination import StandardResultsSetPagination
from apps.core.responses import success_response
from apps.messaging.models import Message
from apps.messaging.selectors import (
    get_conversation_messages,
    get_conversation_or_404,
    get_member_or_403,
    get_total_unread_count,
    get_user_conversations,
    search_user_messages,
)
from apps.messaging.serializers import (
    AddMembersSerializer,
    ConversationMemberSerializer,
    ConversationSerializer,
    CreateConversationSerializer,
    EditMessageSerializer,
    MessageReactionSerializer,
    MessageReadSerializer,
    MessageSerializer,
    SendMessageSerializer,
    ToggleReactionSerializer,
    UpdateConversationSerializer,
    UserEncryptionKeySerializer,
    UserPublicKeySerializer,
)
from apps.messaging.services import (
    add_group_members,
    add_or_toggle_reaction,
    create_group_conversation,
    delete_message,
    edit_message,
    get_or_create_direct_conversation,
    mark_conversation_read,
    mark_message_read,
    remove_group_member,
    send_message,
    update_conversation_settings,
)


def _get_message_for_member(message_id, user) -> Message:
    message = (
        Message.objects.select_related('conversation', 'sender')
        .filter(id=message_id)
        .first()
    )
    if message is None:
        raise NotFound('Message not found.')
    get_member_or_403(message.conversation, user)
    return message


class ConversationListCreateView(APIView):
    """List the authenticated user's conversations or start a new 1:1 / group chat."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: ConversationSerializer(many=True)}, tags=['Messaging'])
    def get(self, request):
        folder = request.query_params.get('folder') or None
        archived = request.query_params.get('archived', 'false').lower() in ('true', '1')
        search = request.query_params.get('search') or None

        queryset = get_user_conversations(
            user=request.user,
            folder=folder,
            archived=archived,
            search=search,
        )
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = ConversationSerializer(page, many=True, context={'request': request})
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        request=CreateConversationSerializer,
        responses={201: ConversationSerializer},
        tags=['Messaging'],
    )
    def post(self, request):
        serializer = CreateConversationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        if data['type'] == 'direct':
            conversation, created = get_or_create_direct_conversation(
                creator=request.user,
                target_user_id=data['participant_ids'][0],
            )
            code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
            msg = 'Conversation created.' if created else 'Existing conversation retrieved.'
        else:
            conversation = create_group_conversation(
                creator=request.user,
                participant_ids=data['participant_ids'],
                title=data.get('title', ''),
                avatar_url=data.get('avatar_url', ''),
            )
            code = status.HTTP_201_CREATED
            msg = 'Group conversation created.'

        conversation = get_conversation_or_404(conversation.id)
        return success_response(
            data=ConversationSerializer(conversation, context={'request': request}).data,
            message=msg,
            status_code=code,
        )


class ConversationDetailView(APIView):
    """Retrieve or update a conversation (only accessible to its members)."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: ConversationSerializer}, tags=['Messaging'])
    def get(self, request, conversation_id):
        conversation = get_conversation_or_404(conversation_id)
        get_member_or_403(conversation, request.user)
        return success_response(
            data=ConversationSerializer(conversation, context={'request': request}).data,
            message='Conversation retrieved successfully.',
        )

    @extend_schema(
        request=UpdateConversationSerializer,
        responses={200: ConversationSerializer},
        tags=['Messaging'],
    )
    def patch(self, request, conversation_id):
        conversation = get_conversation_or_404(conversation_id)
        member = get_member_or_403(conversation, request.user)
        serializer = UpdateConversationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        update_conversation_settings(
            conversation=conversation,
            member=member,
            data=serializer.validated_data,
        )
        conversation = get_conversation_or_404(conversation_id)
        return success_response(
            data=ConversationSerializer(conversation, context={'request': request}).data,
            message='Conversation updated successfully.',
        )


class ConversationMembersView(APIView):
    """Add participants to a group conversation."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=AddMembersSerializer,
        responses={201: ConversationMemberSerializer(many=True)},
        tags=['Messaging'],
    )
    def post(self, request, conversation_id):
        conversation = get_conversation_or_404(conversation_id)
        actor_member = get_member_or_403(conversation, request.user)
        serializer = AddMembersSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        created = add_group_members(
            conversation=conversation,
            actor_member=actor_member,
            user_ids=serializer.validated_data['user_ids'],
        )
        return success_response(
            data=ConversationMemberSerializer(created, many=True).data,
            message='Participants added successfully.',
            status_code=status.HTTP_201_CREATED,
        )


class ConversationMemberRemoveView(APIView):
    """Remove a participant from a group conversation."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Messaging'])
    def delete(self, request, conversation_id, user_id):
        conversation = get_conversation_or_404(conversation_id)
        actor_member = get_member_or_403(conversation, request.user)
        remove_group_member(
            conversation=conversation,
            actor_member=actor_member,
            target_user_id=user_id,
        )
        return success_response(message='Participant removed successfully.')


class ConversationMessagesView(APIView):
    """List paginated message history or send a new message in a conversation."""

    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    @extend_schema(responses={200: MessageSerializer(many=True)}, tags=['Messaging'])
    def get(self, request, conversation_id):
        conversation = get_conversation_or_404(conversation_id)
        get_member_or_403(conversation, request.user)

        queryset = get_conversation_messages(conversation=conversation, user=request.user)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = MessageSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)

    @extend_schema(
        request=SendMessageSerializer,
        responses={201: MessageSerializer},
        tags=['Messaging'],
    )
    def post(self, request, conversation_id):
        conversation = get_conversation_or_404(conversation_id)
        get_member_or_403(conversation, request.user)

        serializer = SendMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        files = request.FILES.getlist('attachments') or data.get('attachments', [])
        message = send_message(
            conversation=conversation,
            sender=request.user,
            content=data.get('content', ''),
            reply_to_id=data.get('reply_to'),
            attachments=files,
            client_msg_id=data.get('client_msg_id', ''),
            is_encrypted=data.get('is_encrypted', False),
            encryption_iv=data.get('encryption_iv', ''),
        )
        return success_response(
            data=MessageSerializer(message).data,
            message='Message sent successfully.',
            status_code=status.HTTP_201_CREATED,
        )


class ConversationReadView(APIView):
    """Mark all unread messages in a conversation as read."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Messaging'])
    def post(self, request, conversation_id):
        conversation = get_conversation_or_404(conversation_id)
        get_member_or_403(conversation, request.user)
        count = mark_conversation_read(conversation=conversation, user=request.user)
        return success_response(
            data={'marked_read': count},
            message='Conversation marked as read.',
        )


class MessageDetailView(APIView):
    """Edit or delete a specific message."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=EditMessageSerializer,
        responses={200: MessageSerializer},
        tags=['Messaging'],
    )
    def patch(self, request, message_id):
        message = _get_message_for_member(message_id, request.user)
        serializer = EditMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated = edit_message(
            message=message,
            actor=request.user,
            content=serializer.validated_data['content'],
            encryption_iv=serializer.validated_data.get('encryption_iv', ''),
        )
        return success_response(
            data=MessageSerializer(updated).data,
            message='Message updated successfully.',
        )

    @extend_schema(tags=['Messaging'])
    def delete(self, request, message_id):
        message = _get_message_for_member(message_id, request.user)
        scope = request.query_params.get('scope', 'me')
        if scope not in ('me', 'everyone'):
            scope = 'me'
        delete_message(message=message, actor=request.user, scope=scope)
        return success_response(message='Message deleted successfully.')


class MessageReactionView(APIView):
    """Toggle an emoji reaction on a message."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=ToggleReactionSerializer,
        responses={200: MessageReactionSerializer},
        tags=['Messaging'],
    )
    def post(self, request, message_id):
        message = _get_message_for_member(message_id, request.user)
        serializer = ToggleReactionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reaction, added = add_or_toggle_reaction(
            message=message,
            user=request.user,
            emoji=serializer.validated_data['emoji'],
        )
        return success_response(
            data={
                'added': added,
                'reaction': MessageReactionSerializer(reaction).data if reaction else None,
            },
            message='Reaction added.' if added else 'Reaction removed.',
        )


class MessageReadView(APIView):
    """Mark a specific message as read."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: MessageReadSerializer}, tags=['Messaging'])
    def post(self, request, message_id):
        message = _get_message_for_member(message_id, request.user)
        read_obj = mark_message_read(message=message, user=request.user)
        return success_response(
            data=MessageReadSerializer(read_obj).data,
            message='Message marked as read.',
        )


class MessageSearchView(APIView):
    """Search messages across the authenticated user's conversations."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: MessageSerializer(many=True)}, tags=['Messaging'])
    def get(self, request):
        query = request.query_params.get('q', '').strip()
        if not query:
            return success_response(data={'results': [], 'pagination': {'count': 0}})

        queryset = search_user_messages(user=request.user, query=query)
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(queryset, request)
        serializer = MessageSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class UnreadCountView(APIView):
    """Return total unread message count across all inbox conversations."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Messaging'])
    def get(self, request):
        total = get_total_unread_count(request.user)
        return success_response(
            data={'unread_count': total},
            message='Unread count retrieved successfully.',
        )


class OwnEncryptionKeyView(APIView):
    """Retrieve or save the authenticated user's E2EE key bundle."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UserEncryptionKeySerializer}, tags=['Messaging'])
    def get(self, request):
        from apps.messaging.models import UserEncryptionKey

        key_obj = UserEncryptionKey.objects.filter(user=request.user).first()
        if key_obj is None:
            return success_response(
                data=None,
                message='No encryption key configured yet.',
            )
        return success_response(
            data=UserEncryptionKeySerializer(key_obj).data,
            message='Encryption key retrieved successfully.',
        )

    @extend_schema(
        request=UserEncryptionKeySerializer,
        responses={200: UserEncryptionKeySerializer},
        tags=['Messaging'],
    )
    def post(self, request):
        return self.put(request)

    @extend_schema(
        request=UserEncryptionKeySerializer,
        responses={200: UserEncryptionKeySerializer},
        tags=['Messaging'],
    )
    def put(self, request):
        from rest_framework.exceptions import ValidationError
        from apps.messaging.models import UserEncryptionKey

        serializer = UserEncryptionKeySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = dict(serializer.validated_data)
        confirm_key_reset = validated.pop('confirm_key_reset', False)

        existing = UserEncryptionKey.objects.filter(user=request.user).first()
        if existing and existing.public_key != validated['public_key'] and not confirm_key_reset:
            raise ValidationError(
                {
                    'public_key': [
                        'Replacing an existing public key requires confirm_key_reset=true.'
                    ]
                }
            )

        key_obj, _ = UserEncryptionKey.objects.update_or_create(
            user=request.user,
            defaults=validated,
        )
        return success_response(
            data=UserEncryptionKeySerializer(key_obj).data,
            message='Encryption key saved successfully.',
        )


class UserPublicKeyView(APIView):
    """Retrieve another user's public ECDH key for E2EE messaging."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UserPublicKeySerializer}, tags=['Messaging'])
    def get(self, request, user_id):
        from apps.messaging.models import UserEncryptionKey

        key_obj = UserEncryptionKey.objects.select_related('user').filter(user_id=user_id).first()
        if key_obj is None:
            return success_response(
                data=None,
                message='User has not initialized encryption keys yet.',
            )
        return success_response(
            data=UserPublicKeySerializer(key_obj).data,
            message='Public key retrieved successfully.',
        )
