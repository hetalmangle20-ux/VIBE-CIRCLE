import hashlib
import logging
import re
from datetime import timedelta
from urllib.parse import urlparse

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import exceptions

from apps.core.storage import (
    build_media_upload_path,
    get_media_storage,
    validate_image_file,
    validate_video_file,
)
from apps.reels.models import (
    Reel,
    ReelComment,
    ReelHashtag,
    ReelLike,
    ReelSave,
    ReelShare,
    ReelView,
)

logger = logging.getLogger('vibe_circle')
HASHTAG_RE = re.compile(r'#([a-zA-Z0-9_]{2,50})')
VIEW_DEDUP_HOURS = 1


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


def _sync_reel_hashtags(reel: Reel, caption: str) -> None:
    tags = {m.lower() for m in HASHTAG_RE.findall(caption or '')}
    old_tags = list(reel.hashtags.all())
    if old_tags:
        reel.hashtags.clear()
        for old_tag in old_tags:
            ReelHashtag.objects.filter(pk=old_tag.pk, reels_count__gt=0).update(
                reels_count=F('reels_count') - 1
            )

    new_objs = []
    for tag_name in tags:
        tag_obj, _ = ReelHashtag.objects.get_or_create(name=tag_name)
        new_objs.append(tag_obj)

    if new_objs:
        reel.hashtags.add(*new_objs)
        ReelHashtag.objects.filter(pk__in=[t.pk for t in new_objs]).update(
            reels_count=F('reels_count') + 1
        )


def build_viewer_key(request) -> str:
    """Return a deterministic viewer key for view deduplication."""
    if request.user and request.user.is_authenticated:
        return f'user:{request.user.id}'
    ip = request.META.get('REMOTE_ADDR', '0.0.0.0')
    ua = request.META.get('HTTP_USER_AGENT', '')
    digest = hashlib.sha256(f'{ip}:{ua}'.encode('utf-8')).hexdigest()[:40]
    return f'anon:{digest}'


@transaction.atomic
def create_reel(
    *,
    user,
    video_file,
    thumbnail_file=None,
    title: str = '',
    caption: str = '',
    audio_track: str = '',
    duration: int = 0,
    aspect_ratio: str = '9:16',
    visibility: str = Reel.VISIBILITY_PUBLIC,
    allow_comments: bool = True,
) -> Reel:
    """Validate media uploads, store files, and create a new Reel."""
    from apps.moderation.enforcement import assert_user_can_post
    assert_user_can_post(user)

    try:
        validate_video_file(video_file)
    except DjangoValidationError as exc:
        raise exceptions.ValidationError({'video_file': exc.messages}) from exc

    if thumbnail_file is not None:
        try:
            validate_image_file(thumbnail_file)
        except DjangoValidationError as exc:
            raise exceptions.ValidationError({'thumbnail': exc.messages}) from exc

    storage = get_media_storage()
    video_path = build_media_upload_path('reels/videos', video_file.name)
    saved_video = storage.save(video_path, video_file)
    video_url = storage.url(saved_video)

    thumbnail_url = ''
    if thumbnail_file is not None:
        thumb_path = build_media_upload_path('reels/thumbnails', thumbnail_file.name)
        saved_thumb = storage.save(thumb_path, thumbnail_file)
        thumbnail_url = storage.url(saved_thumb)

    reel = Reel.objects.create(
        user=user,
        title=title.strip(),
        caption=caption.strip(),
        audio_track=audio_track.strip() or f'Original Audio — {user.display_name}',
        video_file=video_url,
        thumbnail=thumbnail_url,
        duration=duration,
        aspect_ratio=aspect_ratio,
        visibility=visibility,
        processing_status=Reel.STATUS_READY,
        allow_comments=allow_comments,
        published_at=timezone.now(),
    )
    _sync_reel_hashtags(reel, reel.caption)
    logger.info('Created reel id=%s user=%s', reel.id, user.id)
    return reel


@transaction.atomic
def update_reel(*, reel: Reel, actor, data: dict) -> Reel:
    """Update allowed metadata on a reel (owner only)."""
    if reel.user_id != actor.id:
        raise exceptions.PermissionDenied('You can only edit your own reels.')

    updatable = {'title', 'caption', 'audio_track', 'visibility', 'allow_comments'}
    changed = []
    for field in updatable:
        if field in data:
            val = data[field].strip() if isinstance(data[field], str) else data[field]
            setattr(reel, field, val)
            changed.append(field)

    if changed:
        reel.save(update_fields=[*changed, 'updated_at'])
    if 'caption' in data:
        _sync_reel_hashtags(reel, reel.caption)
    return reel


@transaction.atomic
def delete_reel(*, reel: Reel, actor) -> None:
    """Soft-delete a reel and remove managed media files (owner only)."""
    if reel.user_id != actor.id:
        raise exceptions.PermissionDenied('You can only delete your own reels.')

    _delete_local_media_if_managed(reel.video_file)
    _delete_local_media_if_managed(reel.thumbnail)
    _sync_reel_hashtags(reel, '')
    reel.is_deleted = True
    reel.save(update_fields=['is_deleted', 'updated_at'])


@transaction.atomic
def like_reel(*, reel: Reel, user) -> bool:
    """Like a reel idempotently. Returns True if a new like was created."""
    try:
        _, created = ReelLike.objects.get_or_create(reel=reel, user=user)
    except IntegrityError:
        return False

    if created:
        Reel.objects.filter(pk=reel.pk).update(likes_count=F('likes_count') + 1)
        from apps.notifications.models import Notification
        from apps.notifications.services import notify_safe
        notify_safe(
            recipient=reel.user,
            actor=user,
            notification_type=Notification.TYPE_REEL_LIKE,
            target_type='reel',
            target_id=reel.id,
            text='liked your reel.',
            preview=reel.title[:120],
            target_path='/reels',
        )
    return created


@transaction.atomic
def unlike_reel(*, reel: Reel, user) -> bool:
    """Remove a user's like from a reel."""
    deleted, _ = ReelLike.objects.filter(reel=reel, user=user).delete()
    if deleted:
        Reel.objects.filter(pk=reel.pk, likes_count__gt=0).update(likes_count=F('likes_count') - 1)
    return bool(deleted)


@transaction.atomic
def save_reel(*, reel: Reel, user) -> bool:
    """Bookmark a reel idempotently."""
    try:
        _, created = ReelSave.objects.get_or_create(reel=reel, user=user)
    except IntegrityError:
        return False

    if created:
        Reel.objects.filter(pk=reel.pk).update(saves_count=F('saves_count') + 1)
    return created


@transaction.atomic
def unsave_reel(*, reel: Reel, user) -> bool:
    """Remove a reel bookmark."""
    deleted, _ = ReelSave.objects.filter(reel=reel, user=user).delete()
    if deleted:
        Reel.objects.filter(pk=reel.pk, saves_count__gt=0).update(saves_count=F('saves_count') - 1)
    return bool(deleted)


@transaction.atomic
def record_reel_share(*, reel: Reel, user=None) -> int:
    """Record a reel share event and return updated shares_count."""
    ReelShare.objects.create(reel=reel, user=user if (user and user.is_authenticated) else None)
    Reel.objects.filter(pk=reel.pk).update(shares_count=F('shares_count') + 1)
    reel.refresh_from_db(fields=['shares_count'])
    return reel.shares_count


@transaction.atomic
def record_reel_view(
    *,
    reel: Reel,
    viewer_key: str,
    user=None,
    watch_duration: int = 0,
) -> bool:
    """Record a deduplicated reel view (1-hour window per viewer_key)."""
    cutoff = timezone.now() - timedelta(hours=VIEW_DEDUP_HOURS)
    recent = ReelView.objects.filter(
        reel=reel,
        viewer_key=viewer_key,
        created_at__gte=cutoff,
    ).exists()
    if recent:
        return False

    ReelView.objects.create(
        reel=reel,
        user=user if (user and user.is_authenticated) else None,
        viewer_key=viewer_key,
        watch_duration=max(0, watch_duration),
    )
    Reel.objects.filter(pk=reel.pk).update(views_count=F('views_count') + 1)
    return True


@transaction.atomic
def add_reel_comment(*, reel: Reel, user, content: str, parent_comment_id=None) -> ReelComment:
    """Add a comment or reply on a reel if comments are enabled."""
    from apps.moderation.enforcement import assert_user_can_comment
    assert_user_can_comment(user)

    if not reel.allow_comments:
        raise exceptions.PermissionDenied('Comments are disabled for this reel.')

    cleaned = content.strip()
    if not cleaned:
        raise exceptions.ValidationError({'content': ['Comment content cannot be empty.']})

    parent = None
    if parent_comment_id:
        parent = ReelComment.objects.filter(
            id=parent_comment_id,
            reel=reel,
            is_deleted=False,
        ).first()
        if parent is None:
            raise exceptions.ValidationError({'parent_comment': ['Parent comment not found on this reel.']})

    comment = ReelComment.objects.create(
        reel=reel,
        user=user,
        parent_comment=parent,
        content=cleaned,
    )
    Reel.objects.filter(pk=reel.pk).update(comments_count=F('comments_count') + 1)
    from apps.notifications.models import Notification
    from apps.notifications.services import notify_safe
    notify_safe(
        recipient=reel.user,
        actor=user,
        notification_type=Notification.TYPE_REEL_COMMENT,
        target_type='reel',
        target_id=reel.id,
        text='commented on your reel:',
        preview=cleaned[:120],
        target_path='/reels',
    )
    return comment


@transaction.atomic
def delete_reel_comment(*, comment: ReelComment, actor) -> None:
    """Soft-delete a reel comment (allowed for comment author or reel owner)."""
    if comment.user_id != actor.id and comment.reel.user_id != actor.id:
        raise exceptions.PermissionDenied('You do not have permission to delete this comment.')

    if not comment.is_deleted:
        comment.is_deleted = True
        comment.save(update_fields=['is_deleted', 'updated_at'])
        Reel.objects.filter(pk=comment.reel_id, comments_count__gt=0).update(
            comments_count=F('comments_count') - 1
        )
