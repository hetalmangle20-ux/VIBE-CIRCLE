from django.contrib.auth import get_user_model
from django.db.models import Exists, OuterRef, Q, Value, BooleanField
from rest_framework.exceptions import NotFound, PermissionDenied

from apps.reels.models import Reel, ReelComment, ReelLike, ReelSave

User = get_user_model()


def _annotate_viewer_flags(queryset, viewer):
    if viewer and viewer.is_authenticated:
        return queryset.annotate(
            is_liked=Exists(ReelLike.objects.filter(reel=OuterRef('pk'), user=viewer)),
            is_bookmarked=Exists(ReelSave.objects.filter(reel=OuterRef('pk'), user=viewer)),
        )
    return queryset.annotate(
        is_liked=Value(False, output_field=BooleanField()),
        is_bookmarked=Value(False, output_field=BooleanField()),
    )


def get_reels_feed_queryset(*, viewer):
    """Return cursor-paginatable public reels feed with zero N+1 queries."""
    visibility_filter = Q(
        visibility=Reel.VISIBILITY_PUBLIC,
        user__profile__is_private=False,
    )
    if viewer and viewer.is_authenticated:
        visibility_filter |= Q(user=viewer)

    qs = (
        Reel.objects.filter(
            is_deleted=False,
            processing_status=Reel.STATUS_READY,
            user__is_active=True,
        )
        .filter(visibility_filter)
        .select_related('user', 'user__profile')
        .prefetch_related('hashtags')
        .distinct()
    )
    return _annotate_viewer_flags(qs, viewer)


def get_accessible_reel_or_404(*, reel_id, viewer) -> Reel:
    """Return a Reel if accessible to viewer, raising 404 or 403 otherwise."""
    qs = _annotate_viewer_flags(
        Reel.objects.select_related('user', 'user__profile').prefetch_related('hashtags'),
        viewer,
    )
    reel = qs.filter(id=reel_id, is_deleted=False, user__is_active=True).first()
    if reel is None:
        raise NotFound('Reel not found.')

    is_owner = bool(viewer and viewer.is_authenticated and reel.user_id == viewer.id)
    if not is_owner:
        if reel.processing_status != Reel.STATUS_READY:
            raise NotFound('Reel is not available.')
        if reel.visibility != Reel.VISIBILITY_PUBLIC or reel.user.profile.is_private:
            raise PermissionDenied('You do not have permission to view this reel.')

    return reel


def get_user_reels_queryset(*, username: str, viewer):
    """Return reels published by username, respecting account privacy."""
    target_user = User.objects.select_related('profile').filter(
        username__iexact=username.strip(),
        is_active=True,
    ).first()
    if target_user is None:
        raise NotFound('User not found.')

    is_owner = bool(viewer and viewer.is_authenticated and target_user.id == viewer.id)
    if not is_owner and getattr(target_user.profile, 'is_private', False):
        raise PermissionDenied('This account is private.')

    qs = Reel.objects.filter(
        user=target_user,
        is_deleted=False,
    ).select_related('user', 'user__profile').prefetch_related('hashtags')

    if not is_owner:
        qs = qs.filter(
            processing_status=Reel.STATUS_READY,
            visibility=Reel.VISIBILITY_PUBLIC,
        )

    return _annotate_viewer_flags(qs.order_by('-published_at', '-created_at'), viewer)


def get_saved_reels_queryset(*, user):
    """Return reels bookmarked by the authenticated user."""
    saved_ids = ReelSave.objects.filter(user=user).values_list('reel_id', flat=True)
    qs = (
        Reel.objects.filter(
            id__in=saved_ids,
            is_deleted=False,
            processing_status=Reel.STATUS_READY,
            user__is_active=True,
        )
        .filter(Q(visibility=Reel.VISIBILITY_PUBLIC, user__profile__is_private=False) | Q(user=user))
        .select_related('user', 'user__profile')
        .prefetch_related('hashtags')
        .order_by('-created_at')
    )
    return _annotate_viewer_flags(qs, user)


def get_reel_comments_queryset(*, reel: Reel):
    """Return top-level non-deleted comments with prefetched replies."""
    return (
        ReelComment.objects.filter(reel=reel, parent_comment__isnull=True, is_deleted=False)
        .select_related('user', 'user__profile')
        .prefetch_related('replies__user__profile')
        .order_by('created_at')
    )
