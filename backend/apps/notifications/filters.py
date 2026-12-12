import django_filters

from apps.notifications.models import Notification


class NotificationFilter(django_filters.FilterSet):
    """FilterSet for notifications by type, category, or read status."""

    notification_type = django_filters.ChoiceFilter(choices=Notification.TYPE_CHOICES)
    category = django_filters.ChoiceFilter(choices=Notification.CATEGORY_CHOICES)
    is_read = django_filters.BooleanFilter()

    class Meta:
        model = Notification
        fields = ['notification_type', 'category', 'is_read']
