from django.urls import path

from apps.notifications.views import (
    NotificationDeleteView,
    NotificationListView,
    NotificationMarkReadView,
    NotificationPreferencesView,
    NotificationReadAllView,
    NotificationUnreadCountView,
)

urlpatterns = [
    path('', NotificationListView.as_view(), name='notifications-list'),
    path('unread-count/', NotificationUnreadCountView.as_view(), name='notifications-unread-count'),
    path('read-all/', NotificationReadAllView.as_view(), name='notifications-read-all'),
    path('preferences/', NotificationPreferencesView.as_view(), name='notifications-preferences'),
    path('<uuid:notification_id>/read/', NotificationMarkReadView.as_view(), name='notifications-mark-read'),
    path('<uuid:notification_id>/', NotificationDeleteView.as_view(), name='notifications-delete'),
]
