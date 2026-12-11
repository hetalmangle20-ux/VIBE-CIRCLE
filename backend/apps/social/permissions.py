from rest_framework.permissions import BasePermission


class IsFollowRequestTarget(BasePermission):
    """Allow accepting/rejecting a follow request only for the requested user."""

    message = 'Only the target user can respond to this follow request.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(request.user and obj.requested_user_id == request.user.id)


class IsFollowRequestSender(BasePermission):
    """Allow cancelling a follow request only for the requester."""

    message = 'Only the requester can cancel this follow request.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(request.user and obj.requester_id == request.user.id)
