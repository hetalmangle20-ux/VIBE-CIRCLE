import logging
from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import exceptions

from apps.notifications.models import Notification, NotificationPreference
from apps.notifications.selectors import get_or_create_preferences
from apps.social.selectors import is_blocked_between

logger = logging.getLogger('vibe_circle')

TYPE_TO_CATEGORY = {
    Notification.TYPE_FOLLOW: Notification.CATEGORY_FOLLOWS,
    Notification.TYPE_FOLLOW_REQUEST: Notification.CATEGORY_FOLLOWS,
    Notification.TYPE_FOLLOW_REQUEST_ACCEPTED: Notification.CATEGORY_FOLLOWS,
    Notification.TYPE_POST_LIKE: Notification.CATEGORY_LIKES,
    Notification.TYPE_POST_COMMENT: Notification.CATEGORY_COMMENTS,
    Notification.TYPE_POST_COMMENT_REPLY: Notification.CATEGORY_COMMENTS,
    Notification.TYPE_POST_MENTION: Notification.CATEGORY_COMMENTS,
    Notification.TYPE_REEL_LIKE: Notification.CATEGORY_LIKES,
    Notification.TYPE_REEL_COMMENT: Notification.CATEGORY_COMMENTS,
    Notification.TYPE_STORY_REACTION: Notification.CATEGORY_LIKES,
    Notification.TYPE_STORY_REPLY: Notification.CATEGORY_COMMENTS,
    Notification.TYPE_MESSAGE: Notification.CATEGORY_MESSAGES,
    Notification.TYPE_COMMUNITY_JOIN_REQUEST: Notification.CATEGORY_COMMUNITIES,
    Notification.TYPE_COMMUNITY_APPROVED: Notification.CATEGORY_COMMUNITIES,
}

TYPE_TO_PREF_FIELD = {
    Notification.TYPE_FOLLOW: 'follows',
    Notification.TYPE_FOLLOW_REQUEST: 'follows',
    Notification.TYPE_FOLLOW_REQUEST_ACCEPTED: 'follows',
    Notification.TYPE_POST_LIKE: 'likes',
    Notification.TYPE_POST_COMMENT: 'comments',
    Notification.TYPE_POST_COMMENT_REPLY: 'comments',
    Notification.TYPE_POST_MENTION: 'mentions',
    Notification.TYPE_REEL_LIKE: 'likes',
    Notification.TYPE_REEL_COMMENT: 'comments',
    Notification.TYPE_STORY_REACTION: 'likes',
    Notification.TYPE_STORY_REPLY: 'comments',
    Notification.TYPE_MESSAGE: 'messages',
    Notification.TYPE_COMMUNITY_JOIN_REQUEST: 'communities',
    Notification.TYPE_COMMUNITY_APPROVED: 'communities',
}

DEDUP_TYPES = {
    Notification.TYPE_FOLLOW,
    Notification.TYPE_FOLLOW_REQUEST,
    Notification.TYPE_POST_LIKE,
    Notification.TYPE_REEL_LIKE,
    Notification.TYPE_STORY_REACTION,
}


def create_notification(
    *,
    recipient,
    actor=None,
    notification_type: str,
    target_type: str = '',
    target_id=None,
    text: str = '',
    preview: str = '',
    target_path: str = '',
    dedup_window_minutes: int = 60,
) -> Notification | None:
    """Create a notification while enforcing self-guard, blocks, preferences, and dedup."""
    if recipient is None or not recipient.is_active:
        return None
    if actor is not None and actor.id == recipient.id:
        return None
    if actor is not None and is_blocked_between(recipient, actor):
        return None

    prefs = get_or_create_preferences(recipient)
    pref_field = TYPE_TO_PREF_FIELD.get(notification_type)
    if pref_field and not getattr(prefs, pref_field, True):
        return None

    if notification_type in DEDUP_TYPES and actor is not None:
        cutoff = timezone.now() - timedelta(minutes=dedup_window_minutes)
        existing = Notification.objects.filter(
            recipient=recipient,
            actor=actor,
            notification_type=notification_type,
            target_type=target_type,
            target_id=target_id,
            created_at__gte=cutoff,
        ).first()
        if existing is not None:
            return existing

    category = TYPE_TO_CATEGORY.get(notification_type, Notification.CATEGORY_LIKES)
    return Notification.objects.create(
        recipient=recipient,
        actor=actor,
        notification_type=notification_type,
        category=category,
        target_type=target_type,
        target_id=target_id,
        text=text[:255],
        preview=preview[:255],
        target_path=target_path[:255],
    )


def notify_safe(**kwargs) -> Notification | None:
    """Dispatch notification without ever rolling back or failing the caller's primary action."""
    try:
        return create_notification(**kwargs)
    except Exception:
        logger.exception('Failed to dispatch notification type=%s', kwargs.get('notification_type'))
        return None


@transaction.atomic
def mark_notification_read(*, notification_id, user) -> Notification:
    """Mark a single notification as read (recipient only)."""
    notif = Notification.objects.filter(id=notification_id).first()
    if notif is None:
        raise exceptions.NotFound('Notification not found.')
    if notif.recipient_id != user.id:
        raise exceptions.PermissionDenied('You can only modify your own notifications.')

    if not notif.is_read:
        notif.is_read = True
        notif.read_at = timezone.now()
        notif.save(update_fields=['is_read', 'read_at', 'updated_at'])
    return notif


@transaction.atomic
def mark_all_notifications_read(*, user) -> int:
    """Mark all unread notifications for user as read."""
    return Notification.objects.filter(recipient=user, is_read=False).update(
        is_read=True,
        read_at=timezone.now(),
    )


@transaction.atomic
def delete_notification(*, notification_id, user) -> None:
    """Delete a single notification (recipient only)."""
    notif = Notification.objects.filter(id=notification_id).first()
    if notif is None:
        raise exceptions.NotFound('Notification not found.')
    if notif.recipient_id != user.id:
        raise exceptions.PermissionDenied('You can only delete your own notifications.')
    notif.delete()


@transaction.atomic
def update_preferences(*, user, data: dict) -> NotificationPreference:
    """Update notification delivery preferences for user."""
    prefs = get_or_create_preferences(user)
    changed = []
    for field in ('likes', 'comments', 'mentions', 'follows', 'messages', 'communities', 'email_digest'):
        if field in data:
            setattr(prefs, field, data[field])
            changed.append(field)
    if changed:
        prefs.save(update_fields=[*changed, 'updated_at'])
    return prefs
