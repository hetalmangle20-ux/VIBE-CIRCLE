from rest_framework.permissions import BasePermission


class IsProfileOwner(BasePermission):
    """Object-level permission ensuring only the profile owner can modify it."""

    message = 'You can only modify your own profile.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and obj.user_id == request.user.id
        )
