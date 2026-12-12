from django.contrib.auth import get_user_model
from django.db.models import BooleanField, Exists, OuterRef, Q, Value
from rest_framework.exceptions import NotFound, PermissionDenied

from apps.communities.models import CommunityMember
from apps.posts.models import Post, PostComment, PostLike, PostSave
from apps.social.selectors import (
    get_blocked_user_ids,
    get_following_user_ids,
    is_blocked_between,
    is_following,
)

User = get_user_model()


def _annotate_viewer_flags(queryset, viewer):
    if viewer and viewer.is_authenticated:
        return queryset.annotate(
            is_liked=Exists(PostLike.objects.filter(post=OuterRef('pk'), user=viewer)),
            is_bookmarked=Exists(PostSave.objects.filter(post=OuterRef('pk'), user=viewer)),
        )
    return queryset.annotate(
        is_liked=Value(False, output_field=BooleanField()),
        is_bookmarked=Value(False, output_field=BooleanField()),
    )


def get_posts_feed_queryset(*, viewer, tab: str = 'for_you'):
    """Return cursor-paginatable Home Feed queryset with zero N+1 queries."""
    blocked_ids = get_blocked_user_ids(viewer)
    following_ids = get_following_user_ids(viewer)

    visibility_filter = Q(
        visibility=Post.VISIBILITY_PUBLIC,
        user__profile__is_private=False,
    )
    if viewer and viewer.is_authenticated:
        visibility_filter |= Q(user=viewer)
        if following_ids:
            visibility_filter |= Q(
                user_id__in=following_ids,
                visibility__in=[Post.VISIBILITY_PUBLIC, Post.VISIBILITY_FOLLOWERS],
            )

    qs = (
        Post.objects.filter(is_deleted=False, user__is_active=True)
        .exclude(user_id__in=blocked_ids)
        .filter(visibility_filter)
        .filter(Q(community__isnull=True) | Q(community__privacy='public', community__is_active=True))
        .select_related('user', 'user__profile', 'community')
        .prefetch_related('media', 'hashtags', 'mentions__mentioned_user')
        .distinct()
    )

    if tab == 'following' and viewer and viewer.is_authenticated:
        qs = qs.filter(user_id__in=[*following_ids, viewer.id])

    return _annotate_viewer_flags(qs, viewer)


def get_accessible_post_or_404(*, post_id, viewer) -> Post:
    """Return a Post if accessible to viewer, raising 404 or 403 otherwise."""
    qs = _annotate_viewer_flags(
        Post.objects.select_related('user', 'user__profile').prefetch_related(
            'media', 'hashtags', 'mentions__mentioned_user'
        ),
        viewer,
    )
    post = qs.filter(id=post_id, is_deleted=False, user__is_active=True).first()
    if post is None or is_blocked_between(viewer, post.user):
        raise NotFound('Post not found.')

    if post.community_id and post.community and post.community.privacy == 'private':
        is_comm_member = bool(
            viewer
            and viewer.is_authenticated
            and CommunityMember.objects.filter(
                community_id=post.community_id,
                user=viewer,
                status=CommunityMember.STATUS_ACTIVE,
            ).exists()
        )
        if not is_comm_member:
            raise PermissionDenied('You must be an active member of this private community.')

    is_owner = bool(viewer and viewer.is_authenticated and post.user_id == viewer.id)
    if not is_owner:
        viewer_follows = is_following(viewer, post.user)
        if post.user.profile.is_private and not viewer_follows:
            raise PermissionDenied('You do not have permission to view this post.')
        allowed_vis = [Post.VISIBILITY_PUBLIC, Post.VISIBILITY_FOLLOWERS] if viewer_follows else [Post.VISIBILITY_PUBLIC]
        if post.visibility not in allowed_vis:
            raise PermissionDenied('You do not have permission to view this post.')

    return post


def get_user_posts_queryset(*, username: str, viewer):
    """Return posts published by username, respecting account privacy and blocks."""
    target_user = User.objects.select_related('profile').filter(
        username__iexact=username.strip(),
        is_active=True,
    ).first()
    if target_user is None or is_blocked_between(viewer, target_user):
        raise NotFound('User not found.')

    is_owner = bool(viewer and viewer.is_authenticated and target_user.id == viewer.id)
    viewer_follows = is_following(viewer, target_user)
    if not is_owner and getattr(target_user.profile, 'is_private', False) and not viewer_follows:
        raise PermissionDenied('This account is private.')

    qs = (
        Post.objects.filter(user=target_user, is_deleted=False)
        .select_related('user', 'user__profile')
        .prefetch_related('media', 'hashtags', 'mentions__mentioned_user')
    )
    if not is_owner:
        allowed_vis = [Post.VISIBILITY_PUBLIC, Post.VISIBILITY_FOLLOWERS] if viewer_follows else [Post.VISIBILITY_PUBLIC]
        qs = qs.filter(visibility__in=allowed_vis)

    return _annotate_viewer_flags(qs.order_by('-published_at', '-created_at'), viewer)


def get_saved_posts_queryset(*, user):
    """Return posts bookmarked by the authenticated user."""
    saved_ids = PostSave.objects.filter(user=user).values_list('post_id', flat=True)
    qs = (
        Post.objects.filter(id__in=saved_ids, is_deleted=False, user__is_active=True)
        .filter(Q(visibility=Post.VISIBILITY_PUBLIC, user__profile__is_private=False) | Q(user=user))
        .select_related('user', 'user__profile')
        .prefetch_related('media', 'hashtags', 'mentions__mentioned_user')
        .order_by('-created_at')
    )
    return _annotate_viewer_flags(qs, user)


def get_post_comments_queryset(*, post: Post):
    """Return top-level non-deleted comments with prefetched replies."""
    return (
        PostComment.objects.filter(post=post, parent_comment__isnull=True, is_deleted=False)
        .select_related('user', 'user__profile')
        .prefetch_related('replies__user__profile')
        .order_by('created_at')
    )
