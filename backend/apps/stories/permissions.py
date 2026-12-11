from rest_framework.permissions import BasePermission


class IsStoryOwner(BasePermission):
    """Allow story deletion or viewer-list inspection only for the story owner."""

    message = 'You do not have permission to access this story resource.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(request.user and obj.user_id == request.user.id)
