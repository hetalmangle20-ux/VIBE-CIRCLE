from rest_framework.permissions import BasePermission


class IsReelOwner(BasePermission):
    """Allow modifying or deleting a reel only for its owner."""

    message = 'You can only modify or delete your own reels.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(request.user and obj.user_id == request.user.id)


class IsReelCommentOwner(BasePermission):
    """Allow deleting a reel comment for the comment author or reel owner."""

    message = 'You do not have permission to delete this comment.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(
            request.user
            and (obj.user_id == request.user.id or obj.reel.user_id == request.user.id)
        )
