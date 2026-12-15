from django.db.models import Count, OuterRef, Q, Subquery
from rest_framework.exceptions import NotFound, PermissionDenied

from apps.messaging.models import (
    Conversation,
    ConversationMember,
    Message,
    MessageDeletion,
)


def get_conversation_or_404(conversation_id) -> Conversation:
    """Return a Conversation by ID or raise 404."""
    conversation = Conversation.objects.prefetch_related('members__user__profile').filter(id=conversation_id).first()
    if conversation is None:
        raise NotFound('Conversation not found.')
    return conversation


def get_member_or_403(conversation: Conversation, user) -> ConversationMember:
    """Return ConversationMember for user or raise PermissionDenied."""
    member = ConversationMember.objects.select_related('user').filter(
        conversation=conversation,
        user=user,
    ).first()
    if member is None:
        raise PermissionDenied('You are not a member of this conversation.')
    return member


def get_user_conversations(
    *,
    user,
    folder: str | None = None,
    archived: bool = False,
    search: str | None = None,
):
    """Return conversations for the authenticated user ordered by latest activity."""
    member_qs = ConversationMember.objects.filter(
        user=user,
        is_archived=archived,
    )
    if folder:
        member_qs = member_qs.filter(folder=folder)

    conv_ids = member_qs.values_list('conversation_id', flat=True)
    queryset = (
        Conversation.objects.filter(id__in=conv_ids)
        .prefetch_related('members__user__profile')
        .order_by('-last_message_at', '-created_at')
    )

    if search:
        q = search.strip()
        if q:
            queryset = queryset.filter(
                Q(title__icontains=q)
                | Q(members__user__username__icontains=q)
                | Q(members__user__display_name__icontains=q)
            ).distinct()

    return queryset


def compute_unread_count_for_member(member: ConversationMember) -> int:
    """Count unread messages in a conversation for a specific member."""
    qs = Message.objects.filter(
        conversation_id=member.conversation_id,
        is_deleted_for_everyone=False,
    ).exclude(sender_id=member.user_id).exclude(
        deletions__user_id=member.user_id,
    )
    if member.last_read_at is not None:
        qs = qs.filter(created_at__gt=member.last_read_at)
    return qs.count()


def get_total_unread_count(user) -> int:
    """Return total unread messages across all non-archived conversations for user."""
    members = ConversationMember.objects.filter(user=user, is_archived=False)
    return sum(compute_unread_count_for_member(m) for m in members)


def get_conversation_messages(*, conversation: Conversation, user):
    """Return paginated-ready message queryset excluding per-user deletions."""
    deleted_ids = MessageDeletion.objects.filter(user=user).values_list('message_id', flat=True)
    return (
        Message.objects.filter(conversation=conversation)
        .exclude(id__in=deleted_ids)
        .select_related('sender', 'sender__profile', 'reply_to', 'reply_to__sender')
        .prefetch_related('attachments', 'reactions__user', 'reads__user')
        .order_by('-created_at')
    )


def search_user_messages(*, user, query: str):
    """Search non-deleted messages across conversations the user belongs to."""
    conv_ids = ConversationMember.objects.filter(user=user).values_list('conversation_id', flat=True)
    deleted_ids = MessageDeletion.objects.filter(user=user).values_list('message_id', flat=True)
    return (
        Message.objects.filter(
            conversation_id__in=conv_ids,
            is_deleted_for_everyone=False,
            is_encrypted=False,
            content__icontains=query.strip(),
        )
        .exclude(id__in=deleted_ids)
        .select_related('sender', 'sender__profile', 'conversation')
        .prefetch_related('attachments', 'reactions__user', 'reads__user')
        .order_by('-created_at')
    )
