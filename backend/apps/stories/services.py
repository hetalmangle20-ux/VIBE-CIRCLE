import logging
import os
from datetime import timedelta
from urllib.parse import urlparse

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import exceptions

from apps.core.storage import (
    ALLOWED_IMAGE_EXTENSIONS,
    ALLOWED_VIDEO_EXTENSIONS,
    build_media_upload_path,
    get_media_storage,
    validate_image_file,
    validate_video_file,
)
from apps.stories.models import (
    Story,
    StoryHighlight,
    StoryHighlightItem,
    StoryHighlightItem as HighlightItem,
    StoryReaction,
    StoryReply,
    StoryView,
)

logger = logging.getLogger('vibe_circle')
STORY_TTL_HOURS = 24


def _delete_local_media_if_managed(media_url: str) -> None:
    if not media_url:
        return
    media_prefix = settings.MEDIA_URL.rstrip('/') + '/'
    parsed_path = urlparse(media_url).path
    if not parsed_path.startswith(media_prefix):
        return
    relative_path = parsed_path[len(media_prefix):]
    storage = get_media_storage()
    if relative_path and storage.exists(relative_path):
        storage.delete(relative_path)


def _detect_and_validate_story_media(uploaded_file) -> str:
    ext = os.path.splitext(uploaded_file.name)[1].lower()
    try:
        if ext in ALLOWED_IMAGE_EXTENSIONS:
            validate_image_file(uploaded_file)
            return Story.TYPE_IMAGE
        if ext in ALLOWED_VIDEO_EXTENSIONS:
            validate_video_file(uploaded_file)
            return Story.TYPE_VIDEO
    except DjangoValidationError as exc:
        raise exceptions.ValidationError({'media_file': exc.messages}) from exc

    raise exceptions.ValidationError(
        {'media_file': [f'Unsupported story media format "{ext}".']}
    )


@transaction.atomic
def create_story(
    *,
    user,
    media_file,
    caption: str = '',
    visibility: str = Story.VISIBILITY_PUBLIC,
    allow_replies: bool = True,
) -> Story:
    """Validate and upload story media with backend-enforced 24-hour expiry."""
    from apps.moderation.enforcement import assert_user_can_post
    assert_user_can_post(user)

    media_type = _detect_and_validate_story_media(media_file)
    storage = get_media_storage()
    path = build_media_upload_path(f'stories/{media_type}s', media_file.name)
    saved_path = storage.save(path, media_file)
    media_url = storage.url(saved_path)

    story = Story.objects.create(
        user=user,
        media_type=media_type,
        media_file=media_url,
        caption=caption.strip(),
        visibility=visibility,
        allow_replies=allow_replies,
        expires_at=timezone.now() + timedelta(hours=STORY_TTL_HOURS),
    )
    logger.info('Created story id=%s user=%s expires_at=%s', story.id, user.id, story.expires_at)
    return story


@transaction.atomic
def delete_story(*, story: Story, actor) -> None:
    """Soft-delete own story and remove managed media if not pinned in a highlight."""
    if story.user_id != actor.id:
        raise exceptions.PermissionDenied('You can only delete your own stories.')

    in_highlight = HighlightItem.objects.filter(story=story).exists()
    if not in_highlight:
        _delete_local_media_if_managed(story.media_file)
        _delete_local_media_if_managed(story.thumbnail)

    story.is_deleted = True
    story.save(update_fields=['is_deleted', 'updated_at'])


@transaction.atomic
def record_story_view(*, story: Story, viewer) -> bool:
    """Record a unique story view for viewer. Returns True if newly viewed."""
    try:
        _, created = StoryView.objects.get_or_create(story=story, viewer=viewer)
    except IntegrityError:
        return False

    if created:
        Story.objects.filter(pk=story.pk).update(views_count=F('views_count') + 1)
    return created


@transaction.atomic
def react_to_story(*, story: Story, user, emoji: str) -> StoryReaction:
    """Set or update user's emoji reaction on a story."""
    cleaned = emoji.strip()
    if not cleaned:
        raise exceptions.ValidationError({'emoji': ['Emoji is required.']})

    reaction, _ = StoryReaction.objects.update_or_create(
        story=story,
        user=user,
        defaults={'emoji': cleaned},
    )
    from apps.notifications.models import Notification
    from apps.notifications.services import notify_safe
    notify_safe(
        recipient=story.user,
        actor=user,
        notification_type=Notification.TYPE_STORY_REACTION,
        target_type='story',
        target_id=story.id,
        text=f'reacted {cleaned} to your story.',
        target_path='/',
    )
    return reaction


@transaction.atomic
def reply_to_story(*, story: Story, user, content: str) -> StoryReply:
    """Send a reply to a story if replies are enabled."""
    from apps.moderation.enforcement import assert_user_can_message
    assert_user_can_message(user)

    if not story.allow_replies:
        raise exceptions.PermissionDenied('Replies are disabled for this story.')

    cleaned = content.strip()
    if not cleaned:
        raise exceptions.ValidationError({'content': ['Reply content cannot be empty.']})

    reply = StoryReply.objects.create(story=story, user=user, content=cleaned)
    from apps.notifications.models import Notification
    from apps.notifications.services import notify_safe
    notify_safe(
        recipient=story.user,
        actor=user,
        notification_type=Notification.TYPE_STORY_REPLY,
        target_type='story',
        target_id=story.id,
        text='replied to your story:',
        preview=cleaned[:120],
        target_path='/',
    )
    return reply


@transaction.atomic
def create_highlight(
    *,
    user,
    title: str,
    story_ids: list,
    cover_image: str = '',
) -> StoryHighlight:
    """Create a profile story highlight from the user's own stories."""
    cleaned_title = title.strip()
    if not cleaned_title:
        raise exceptions.ValidationError({'title': ['Highlight title is required.']})

    stories = list(Story.objects.filter(id__in=story_ids, user=user, is_deleted=False))
    if len(stories) != len(set(str(sid) for sid in story_ids)):
        raise exceptions.ValidationError(
            {'story_ids': ['All stories in a highlight must exist and belong to you.']}
        )

    cover = cover_image.strip() or (stories[0].media_file if stories else '')
    highlight = StoryHighlight.objects.create(
        user=user,
        title=cleaned_title,
        cover_image=cover,
    )
    items = [
        StoryHighlightItem(highlight=highlight, story=s, position=idx)
        for idx, s in enumerate(stories)
    ]
    StoryHighlightItem.objects.bulk_create(items)
    return highlight


@transaction.atomic
def cleanup_expired_stories(*, grace_hours: int = 24) -> int:
    """
    Idempotently soft-delete expired stories past the grace period and remove
    managed media files for stories not preserved in highlights.
    """
    cutoff = timezone.now() - timedelta(hours=grace_hours)
    highlighted_story_ids = StoryHighlightItem.objects.values_list('story_id', flat=True)
    expired_qs = Story.objects.filter(
        is_deleted=False,
        expires_at__lte=cutoff,
    ).exclude(id__in=highlighted_story_ids)

    count = 0
    for story in expired_qs:
        _delete_local_media_if_managed(story.media_file)
        _delete_local_media_if_managed(story.thumbnail)
        story.is_deleted = True
        story.save(update_fields=['is_deleted', 'updated_at'])
        count += 1

    logger.info('Cleaned up %d expired stories (cutoff=%s)', count, cutoff)
    return count
