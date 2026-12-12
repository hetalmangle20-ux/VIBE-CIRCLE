from rest_framework.permissions import BasePermission


class IsPostOwner(BasePermission):
    """Allow modifying or deleting a post only for its owner."""

    message = 'You can only modify or delete your own posts.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(request.user and obj.user_id == request.user.id)


class IsPostCommentOwner(BasePermission):
    """Allow editing for comment author, or deleting for comment author / post owner."""

    message = 'You do not have permission to modify this comment.'

    def has_object_permission(self, request, view, obj) -> bool:
        if not request.user:
            return False
        if request.method == 'PATCH':
            return obj.user_id == request.user.id
        return obj.user_id == request.user.id or obj.post.user_id == request.user.id
