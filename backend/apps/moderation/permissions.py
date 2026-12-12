from rest_framework.permissions import BasePermission


class IsModeratorOrSuperAdmin(BasePermission):
    """Allow access only to moderators (is_staff) or SuperAdmins (is_superuser)."""

    message = 'Moderator or administrator privileges are required.'

    def has_permission(self, request, view) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.is_staff or request.user.is_superuser)
        )


class IsSuperAdmin(BasePermission):
    """Allow access only to SuperAdmins (is_superuser)."""

    message = 'SuperAdmin privileges are required.'

    def has_permission(self, request, view) -> bool:
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_superuser
        )
