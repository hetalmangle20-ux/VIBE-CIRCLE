from rest_framework.permissions import BasePermission

from apps.communities.models import CommunityMember


def get_active_member(community, user) -> CommunityMember | None:
    if not user or not user.is_authenticated:
        return None
    return CommunityMember.objects.filter(
        community=community,
        user=user,
        status=CommunityMember.STATUS_ACTIVE,
    ).first()


class IsCommunityOwner(BasePermission):
    """Allow action only for the community owner."""

    message = 'Only the community owner can perform this action.'

    def has_object_permission(self, request, view, obj) -> bool:
        member = get_active_member(obj, request.user)
        return bool(member and member.role == CommunityMember.ROLE_OWNER)


class IsCommunityAdminOrOwner(BasePermission):
    """Allow action for community owner or admins."""

    message = 'Only community admins or the owner can perform this action.'

    def has_object_permission(self, request, view, obj) -> bool:
        member = get_active_member(obj, request.user)
        return bool(
            member
            and member.role in (CommunityMember.ROLE_OWNER, CommunityMember.ROLE_ADMIN)
        )


class IsCommunityModeratorOrAbove(BasePermission):
    """Allow moderation actions for owner, admins, and moderators."""

    message = 'Moderator, admin, or owner role is required.'

    def has_object_permission(self, request, view, obj) -> bool:
        member = get_active_member(obj, request.user)
        return bool(
            member
            and member.role
            in (
                CommunityMember.ROLE_OWNER,
                CommunityMember.ROLE_ADMIN,
                CommunityMember.ROLE_MODERATOR,
            )
        )
