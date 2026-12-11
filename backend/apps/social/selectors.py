from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework.exceptions import NotFound, PermissionDenied

from apps.social.models import Follow, FollowRequest, UserBlock

User = get_user_model()


def is_blocked_between(user_a, user_b) -> bool:
    """Return True if either user has blocked the other."""
    if not user_a or not user_b:
        return False
    if not getattr(user_a, 'is_authenticated', False) or not getattr(user_b, 'is_authenticated', False):
        return False
    if user_a.id == user_b.id:
        return False
    return UserBlock.objects.filter(
        Q(blocker=user_a, blocked=user_b) | Q(blocker=user_b, blocked=user_a)
    ).exists()


def get_blocked_user_ids(user) -> set:
    """Return all user IDs blocked by or blocking the given user."""
    if not user or not getattr(user, 'is_authenticated', False):
        return set()
    rows = UserBlock.objects.filter(Q(blocker=user) | Q(blocked=user)).values_list(
        'blocker_id', 'blocked_id'
    )
    ids = set()
    for blocker_id, blocked_id in rows:
        if blocker_id != user.id:
            ids.add(blocker_id)
        if blocked_id != user.id:
            ids.add(blocked_id)
    return ids


def is_following(follower, target_user) -> bool:
    """Return True if follower follows target_user."""
    if not follower or not target_user:
        return False
    if not getattr(follower, 'is_authenticated', False):
        return False
    return Follow.objects.filter(follower=follower, following=target_user).exists()


def get_following_user_ids(user) -> list:
    """Return list of user IDs that the given user follows."""
    if not user or not getattr(user, 'is_authenticated', False):
        return []
    return list(Follow.objects.filter(follower=user).values_list('following_id', flat=True))


def get_follow_status(*, viewer, target_user) -> dict:
    """Return follow, request, and block status between viewer and target_user."""
    blocked_by_me = UserBlock.objects.filter(blocker=viewer, blocked=target_user).exists()
    blocked_me = UserBlock.objects.filter(blocker=target_user, blocked=viewer).exists()
    following = Follow.objects.filter(follower=viewer, following=target_user).exists()
    followed_by = Follow.objects.filter(follower=target_user, following=viewer).exists()
    pending_out = FollowRequest.objects.filter(
        requester=viewer,
        requested_user=target_user,
        status=FollowRequest.STATUS_PENDING,
    ).first()
    pending_in = FollowRequest.objects.filter(
        requester=target_user,
        requested_user=viewer,
        status=FollowRequest.STATUS_PENDING,
    ).first()
    return {
        'is_following': following,
        'is_followed_by': followed_by,
        'outgoing_request_status': pending_out.status if pending_out else None,
        'outgoing_request_id': str(pending_out.id) if pending_out else None,
        'incoming_request_status': pending_in.status if pending_in else None,
        'incoming_request_id': str(pending_in.id) if pending_in else None,
        'is_blocked': blocked_by_me,
        'is_blocked_by': blocked_me,
    }


def _assert_can_view_connections(*, viewer, target_user) -> None:
    if is_blocked_between(viewer, target_user):
        raise NotFound('User not found.')
    is_owner = bool(viewer and viewer.is_authenticated and viewer.id == target_user.id)
    if not is_owner and getattr(target_user.profile, 'is_private', False):
        if not is_following(viewer, target_user):
            raise PermissionDenied('This account is private.')


def get_followers_queryset(*, target_user, viewer):
    """Return Follow queryset for target_user's followers, respecting privacy & blocks."""
    _assert_can_view_connections(viewer=viewer, target_user=target_user)
    blocked_ids = get_blocked_user_ids(viewer)
    return (
        Follow.objects.filter(following=target_user, follower__is_active=True)
        .exclude(follower_id__in=blocked_ids)
        .select_related('follower', 'follower__profile')
        .order_by('-created_at')
    )


def get_following_queryset(*, target_user, viewer):
    """Return Follow queryset for accounts target_user follows, respecting privacy & blocks."""
    _assert_can_view_connections(viewer=viewer, target_user=target_user)
    blocked_ids = get_blocked_user_ids(viewer)
    return (
        Follow.objects.filter(follower=target_user, following__is_active=True)
        .exclude(following_id__in=blocked_ids)
        .select_related('following', 'following__profile')
        .order_by('-created_at')
    )


def get_pending_follow_requests(*, user, direction: str = 'incoming'):
    """Return pending incoming or outgoing follow requests for user."""
    if direction == 'outgoing':
        return (
            FollowRequest.objects.filter(requester=user, status=FollowRequest.STATUS_PENDING)
            .select_related('requested_user', 'requested_user__profile')
            .order_by('-created_at')
        )
    return (
        FollowRequest.objects.filter(requested_user=user, status=FollowRequest.STATUS_PENDING)
        .select_related('requester', 'requester__profile')
        .order_by('-created_at')
    )


def get_suggested_users_queryset(*, user):
    """Return active users not already followed and not blocked."""
    following_ids = get_following_user_ids(user)
    blocked_ids = get_blocked_user_ids(user)
    exclude_ids = {user.id, *following_ids, *blocked_ids}
    return (
        User.objects.filter(is_active=True)
        .exclude(id__in=exclude_ids)
        .select_related('profile')
        .order_by('-profile__followers_count', '-created_at')
    )


def get_blocked_users_queryset(*, user):
    """Return UserBlock rows created by user."""
    return (
        UserBlock.objects.filter(blocker=user)
        .select_related('blocked', 'blocked__profile')
        .order_by('-created_at')
    )
