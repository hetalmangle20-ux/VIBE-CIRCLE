from django.contrib.auth import get_user_model
from django.db.models import BooleanField, Exists, OuterRef, Q, Value
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied

from apps.social.selectors import (
    get_blocked_user_ids,
    get_following_user_ids,
    is_blocked_between,
    is_following,
)
from apps.stories.models import Story, StoryHighlight, StoryView

User = get_user_model()


def _annotate_seen(queryset, viewer):
    if viewer and viewer.is_authenticated:
        return queryset.annotate(
            is_seen=Exists(StoryView.objects.filter(story=OuterRef('pk'), viewer=viewer))
        )
    return queryset.annotate(is_seen=Value(False, output_field=BooleanField()))


def get_active_stories_queryset(*, viewer):
    """Return active (non-expired, non-deleted) stories visible to viewer."""
    now = timezone.now()
    blocked_ids = get_blocked_user_ids(viewer)
    following_ids = get_following_user_ids(viewer)

    visibility_filter = Q(
        visibility=Story.VISIBILITY_PUBLIC,
        user__profile__is_private=False,
    )
    if viewer and viewer.is_authenticated:
        visibility_filter |= Q(user=viewer)
        if following_ids:
            visibility_filter |= Q(
                user_id__in=following_ids,
                visibility__in=[Story.VISIBILITY_PUBLIC, Story.VISIBILITY_FOLLOWERS],
            )

    qs = (
        Story.objects.filter(
            is_deleted=False,
            expires_at__gt=now,
            user__is_active=True,
        )
        .exclude(user_id__in=blocked_ids)
        .filter(visibility_filter)
        .select_related('user', 'user__profile')
        .order_by('created_at')
        .distinct()
    )
    return _annotate_seen(qs, viewer)


def get_grouped_stories_feed(*, viewer) -> list[dict]:
    """Group active stories by creator into StoryGroup payloads matching StoriesBar."""
    stories = list(get_active_stories_queryset(viewer=viewer))
    groups_map: dict = {}
    for story in stories:
        uid = str(story.user_id)
        if uid not in groups_map:
            groups_map[uid] = {
                'id': uid,
                'user': story.user,
                'seen': True,
                'slides': [],
            }
        groups_map[uid]['slides'].append(story)
        if not getattr(story, 'is_seen', False):
            groups_map[uid]['seen'] = False

    return list(groups_map.values())


def get_accessible_story_or_404(*, story_id, viewer) -> Story:
    """Return an active story if accessible to viewer, raising 404 if expired/deleted or 403 if private."""
    now = timezone.now()
    qs = _annotate_seen(Story.objects.select_related('user', 'user__profile'), viewer)
    story = qs.filter(
        id=story_id,
        is_deleted=False,
        expires_at__gt=now,
        user__is_active=True,
    ).first()
    if story is None or is_blocked_between(viewer, story.user):
        raise NotFound('Story not found or has expired.')

    is_owner = bool(viewer and viewer.is_authenticated and story.user_id == viewer.id)
    if not is_owner:
        viewer_follows = is_following(viewer, story.user)
        if story.user.profile.is_private and not viewer_follows:
            raise PermissionDenied('You do not have permission to view this story.')
        allowed_vis = [Story.VISIBILITY_PUBLIC, Story.VISIBILITY_FOLLOWERS] if viewer_follows else [Story.VISIBILITY_PUBLIC]
        if story.visibility not in allowed_vis:
            raise PermissionDenied('You do not have permission to view this story.')

    return story


def get_user_active_stories(*, username: str, viewer):
    """Return active stories for a specific username, respecting account privacy."""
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

    now = timezone.now()
    qs = Story.objects.filter(
        user=target_user,
        is_deleted=False,
        expires_at__gt=now,
    ).select_related('user', 'user__profile')

    if not is_owner:
        allowed_vis = [Story.VISIBILITY_PUBLIC, Story.VISIBILITY_FOLLOWERS] if viewer_follows else [Story.VISIBILITY_PUBLIC]
        qs = qs.filter(visibility__in=allowed_vis)

    return _annotate_seen(qs.order_by('created_at'), viewer)


def get_story_viewers_queryset(*, story: Story, actor):
    """Return viewers list strictly for the story owner."""
    if story.user_id != actor.id:
        raise PermissionDenied('Only the story owner can view the viewers list.')
    return (
        StoryView.objects.filter(story=story)
        .select_related('viewer', 'viewer__profile')
        .order_by('-viewed_at')
    )


def get_user_highlights_queryset(*, username: str, viewer):
    """Return story highlights for a user, respecting profile privacy."""
    target_user = User.objects.select_related('profile').filter(
        username__iexact=username.strip(),
        is_active=True,
    ).first()
    if target_user is None:
        raise NotFound('User not found.')

    is_owner = bool(viewer and viewer.is_authenticated and target_user.id == viewer.id)
    if not is_owner and getattr(target_user.profile, 'is_private', False):
        raise PermissionDenied('This account is private.')

    return (
        StoryHighlight.objects.filter(user=target_user)
        .prefetch_related('items__story')
        .order_by('-created_at')
    )
