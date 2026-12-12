from drf_spectacular.utils import extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.core.pagination import StandardResultsSetPagination
from apps.core.responses import success_response
from apps.notifications.filters import NotificationFilter
from apps.notifications.selectors import (
    get_or_create_preferences,
    get_unread_notifications_count,
    get_user_notifications_queryset,
)
from apps.notifications.serializers import (
    NotificationPreferenceSerializer,
    NotificationSerializer,
)
from apps.notifications.services import (
    delete_notification,
    mark_all_notifications_read,
    mark_notification_read,
    update_preferences,
)


class NotificationListView(APIView):
    """List paginated notifications for the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: NotificationSerializer(many=True)}, tags=['Notifications'])
    def get(self, request):
        filter_tab = request.query_params.get('filter', 'all')
        queryset = get_user_notifications_queryset(user=request.user, filter_tab=filter_tab)
        filtered = NotificationFilter(request.query_params, queryset=queryset).qs
        paginator = StandardResultsSetPagination()
        page = paginator.paginate_queryset(filtered, request)
        serializer = NotificationSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class NotificationUnreadCountView(APIView):
    """Return unread notification count for the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Notifications'])
    def get(self, request):
        count = get_unread_notifications_count(request.user)
        return success_response(
            data={'unread_count': count},
            message='Unread notification count retrieved.',
        )


class NotificationMarkReadView(APIView):
    """Mark a single notification as read."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: NotificationSerializer}, tags=['Notifications'])
    def post(self, request, notification_id):
        notif = mark_notification_read(notification_id=notification_id, user=request.user)
        return success_response(
            data=NotificationSerializer(notif).data,
            message='Notification marked as read.',
        )


class NotificationReadAllView(APIView):
    """Mark all unread notifications as read."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Notifications'])
    def post(self, request):
        count = mark_all_notifications_read(user=request.user)
        return success_response(
            data={'marked_read': count},
            message='All notifications marked as read.',
        )


class NotificationDeleteView(APIView):
    """Delete a single notification belonging to the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(tags=['Notifications'])
    def delete(self, request, notification_id):
        delete_notification(notification_id=notification_id, user=request.user)
        return success_response(message='Notification deleted.')


class NotificationPreferencesView(APIView):
    """Retrieve or update notification preferences for the authenticated user."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: NotificationPreferenceSerializer}, tags=['Notifications'])
    def get(self, request):
        prefs = get_or_create_preferences(request.user)
        return success_response(
            data=NotificationPreferenceSerializer(prefs).data,
            message='Notification preferences retrieved.',
        )

    @extend_schema(
        request=NotificationPreferenceSerializer,
        responses={200: NotificationPreferenceSerializer},
        tags=['Notifications'],
    )
    def patch(self, request):
        serializer = NotificationPreferenceSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        prefs = update_preferences(user=request.user, data=serializer.validated_data)
        return success_response(
            data=NotificationPreferenceSerializer(prefs).data,
            message='Notification preferences updated.',
        )
