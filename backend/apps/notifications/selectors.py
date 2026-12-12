from apps.notifications.models import Notification, NotificationPreference
from apps.social.selectors import get_blocked_user_ids


def get_or_create_preferences(user) -> NotificationPreference:
    """Return NotificationPreference for user, creating defaults if missing."""
    prefs, _ = NotificationPreference.objects.get_or_create(user=user)
    return prefs


def get_user_notifications_queryset(*, user, filter_tab: str = 'all'):
    """Return notifications for user, excluding blocked actors and supporting UI filter pills."""
    blocked_ids = get_blocked_user_ids(user)
    qs = (
        Notification.objects.filter(recipient=user)
        .exclude(actor_id__in=blocked_ids)
        .select_related('actor', 'actor__profile')
        .order_by('-created_at')
    )

    if filter_tab == 'unread':
        qs = qs.filter(is_read=False)
    elif filter_tab == 'likes':
        qs = qs.filter(category=Notification.CATEGORY_LIKES)
    elif filter_tab == 'comments':
        qs = qs.filter(category=Notification.CATEGORY_COMMENTS)
    elif filter_tab == 'follows':
        qs = qs.filter(category=Notification.CATEGORY_FOLLOWS)

    return qs


def get_unread_notifications_count(user) -> int:
    """Return unread notification count excluding blocked actors."""
    blocked_ids = get_blocked_user_ids(user)
    return (
        Notification.objects.filter(recipient=user, is_read=False)
        .exclude(actor_id__in=blocked_ids)
        .count()
    )
