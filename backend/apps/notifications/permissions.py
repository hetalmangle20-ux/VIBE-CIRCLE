from rest_framework.permissions import BasePermission


class IsNotificationRecipient(BasePermission):
    """Allow accessing or modifying a notification only for its recipient."""

    message = 'You can only access your own notifications.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(request.user and obj.recipient_id == request.user.id)
