from rest_framework.permissions import BasePermission


class IsEmailVerified(BasePermission):
    """Allow access only to authenticated users with a verified email address."""

    message = 'Email verification is required to perform this action.'

    def has_permission(self, request, view) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and getattr(request.user, 'is_email_verified', False)
        )


class IsAccountOwner(BasePermission):
    """Object-level permission ensuring only the owning user can modify their account."""

    message = 'You do not have permission to access or modify this account.'

    def has_object_permission(self, request, view, obj) -> bool:
        return bool(request.user and request.user.is_authenticated and obj == request.user)
