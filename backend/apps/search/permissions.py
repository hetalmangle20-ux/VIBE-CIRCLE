from rest_framework.permissions import BasePermission


class IsRecentSearchOwner(BasePermission):
    """Allow modifying or deleting a recent search only for its owner."""

    message = 'You can only manage your own recent searches.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(request.user and obj.user_id == request.user.id)
