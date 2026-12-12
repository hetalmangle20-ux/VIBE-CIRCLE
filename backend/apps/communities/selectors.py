from django.db.models import Q
from rest_framework.exceptions import NotFound, PermissionDenied

from apps.communities.models import Community, CommunityJoinRequest, CommunityMember
from apps.communities.permissions import get_active_member
from apps.posts.models import Post
from apps.posts.selectors import _annotate_viewer_flags
from apps.social.selectors import get_blocked_user_ids


def get_communities_queryset(*, viewer, search: str | None = None):
    """Return active public communities plus private communities where viewer is a member."""
    visibility_filter = Q(privacy=Community.PRIVACY_PUBLIC)
    if viewer and viewer.is_authenticated:
        member_comm_ids = CommunityMember.objects.filter(
            user=viewer,
            status=CommunityMember.STATUS_ACTIVE,
        ).values_list('community_id', flat=True)
        visibility_filter |= Q(id__in=member_comm_ids)

    qs = (
        Community.objects.filter(is_active=True)
        .filter(visibility_filter)
        .select_related('owner', 'owner__profile')
        .distinct()
    )
    if search:
        q = search.strip()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(description__icontains=q) | Q(category__icontains=q))
    return qs


def get_community_by_slug_or_404(*, slug: str, viewer) -> Community:
    """Return an active community by slug, enforcing private community visibility."""
    community = (
        Community.objects.select_related('owner', 'owner__profile')
        .filter(slug=slug.strip().lower(), is_active=True)
        .first()
    )
    if community is None:
        raise NotFound('Community not found.')

    if community.privacy == Community.PRIVACY_PRIVATE:
        if not get_active_member(community, viewer):
            # Allow basic preview or require membership; detail is restricted to members
            raise PermissionDenied('You must be a member to view this private community.')

    return community


def get_community_for_action_or_404(*, slug: str) -> Community:
    """Return an active community by slug for join/leave/moderation checks."""
    community = (
        Community.objects.select_related('owner', 'owner__profile')
        .filter(slug=slug.strip().lower(), is_active=True)
        .first()
    )
    if community is None:
        raise NotFound('Community not found.')
    return community


def get_community_members_queryset(*, community: Community):
    """Return active members of a community."""
    return (
        CommunityMember.objects.filter(
            community=community,
            status=CommunityMember.STATUS_ACTIVE,
            user__is_active=True,
        )
        .select_related('user', 'user__profile')
        .order_by('role', 'joined_at')
    )


def get_pending_join_requests_queryset(*, community: Community):
    """Return pending join requests for a community."""
    return (
        CommunityJoinRequest.objects.filter(
            community=community,
            status=CommunityJoinRequest.STATUS_PENDING,
        )
        .select_related('user', 'user__profile')
        .order_by('created_at')
    )


def get_community_posts_queryset(*, community: Community, viewer):
    """Return non-deleted posts belonging to a community, excluding blocked users."""
    if community.privacy == Community.PRIVACY_PRIVATE and not get_active_member(community, viewer):
        raise PermissionDenied('You must be a member to view posts in this private community.')

    blocked_ids = get_blocked_user_ids(viewer)
    qs = (
        Post.objects.filter(community=community, is_deleted=False, user__is_active=True)
        .exclude(user_id__in=blocked_ids)
        .select_related('user', 'user__profile', 'community')
        .prefetch_related('media', 'hashtags', 'mentions__mentioned_user')
        .order_by('-published_at', '-created_at')
    )
    return _annotate_viewer_flags(qs, viewer)
