from django.contrib.auth import get_user_model
from django.db.models import BooleanField, Exists, OuterRef, Q, Value
from rest_framework.exceptions import NotFound, PermissionDenied

from apps.posts.models import Post, PostComment, PostLike, PostSave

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
    visibility_filter = Q(
        visibility=Post.VISIBILITY_PUBLIC,
        user__profile__is_private=False,
    )
    if viewer and viewer.is_authenticated:
        visibility_filter |= Q(user=viewer)

    qs = (
        Post.objects.filter(is_deleted=False, user__is_active=True)
        .filter(visibility_filter)
        .select_related('user', 'user__profile')
        .prefetch_related('media', 'hashtags', 'mentions__mentioned_user')
        .distinct()
    )

    if tab == 'following' and viewer and viewer.is_authenticated:
        # Phase 7 (Follows) will expand this to followed user IDs
        qs = qs.filter(user=viewer)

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
    if post is None:
        raise NotFound('Post not found.')

    is_owner = bool(viewer and viewer.is_authenticated and post.user_id == viewer.id)
    if not is_owner and (
        post.visibility != Post.VISIBILITY_PUBLIC or post.user.profile.is_private
    ):
        raise PermissionDenied('You do not have permission to view this post.')

    return post


def get_user_posts_queryset(*, username: str, viewer):
    """Return posts published by username, respecting account privacy."""
    target_user = User.objects.select_related('profile').filter(
        username__iexact=username.strip(),
        is_active=True,
    ).first()
    if target_user is None:
        raise NotFound('User not found.')

    is_owner = bool(viewer and viewer.is_authenticated and target_user.id == viewer.id)
    if not is_owner and getattr(target_user.profile, 'is_private', False):
        raise PermissionDenied('This account is private.')

    qs = (
        Post.objects.filter(user=target_user, is_deleted=False)
        .select_related('user', 'user__profile')
        .prefetch_related('media', 'hashtags', 'mentions__mentioned_user')
    )
    if not is_owner:
        qs = qs.filter(visibility=Post.VISIBILITY_PUBLIC)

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
