import logging
import os
import re
from io import BytesIO
from urllib.parse import urlparse

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import F
from django.utils import timezone
from PIL import Image
from rest_framework import exceptions

from apps.core.storage import (
    ALLOWED_IMAGE_EXTENSIONS,
    ALLOWED_VIDEO_EXTENSIONS,
    build_media_upload_path,
    get_media_storage,
    validate_image_file,
    validate_video_file,
)
from apps.posts.models import (
    Post,
    PostComment,
    PostHashtag,
    PostLike,
    PostMedia,
    PostMention,
    PostSave,
    PostShare,
)
from apps.profiles.models import UserProfile

User = get_user_model()
logger = logging.getLogger('vibe_circle')

HASHTAG_RE = re.compile(r'#([a-zA-Z0-9_]{2,50})')
MENTION_RE = re.compile(r'@([a-zA-Z0-9._]{3,24})')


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


def _sync_post_hashtags(post: Post, text: str) -> None:
    tags = {m.lower() for m in HASHTAG_RE.findall(text or '')}
    old_tags = list(post.hashtags.all())
    if old_tags:
        post.hashtags.clear()
        for old_tag in old_tags:
            PostHashtag.objects.filter(pk=old_tag.pk, posts_count__gt=0).update(
                posts_count=F('posts_count') - 1
            )

    new_objs = []
    for tag_name in tags:
        tag_obj, _ = PostHashtag.objects.get_or_create(name=tag_name)
        new_objs.append(tag_obj)

    if new_objs:
        post.hashtags.add(*new_objs)
        PostHashtag.objects.filter(pk__in=[t.pk for t in new_objs]).update(
            posts_count=F('posts_count') + 1
        )


def _sync_post_mentions(post: Post, content: str) -> None:
    usernames = {m.lower() for m in MENTION_RE.findall(content or '')}
    post.mentions.all().delete()
    if not usernames:
        return

    mentioned_users = list(User.objects.filter(username__in=usernames, is_active=True))
    PostMention.objects.bulk_create(
        [PostMention(post=post, mentioned_user=u) for u in mentioned_users],
        ignore_conflicts=True,
    )
    from apps.notifications.models import Notification
    from apps.notifications.services import notify_safe
    for u in mentioned_users:
        notify_safe(
            recipient=u,
            actor=post.user,
            notification_type=Notification.TYPE_POST_MENTION,
            target_type='post',
            target_id=post.id,
            text='mentioned you in a post:',
            preview=post.content[:120],
            target_path=f'/?post={post.id}',
        )


def _validate_and_inspect_media(uploaded_file) -> tuple[str, int | None, int | None]:
    """Validate media file content/size and return (media_type, width, height)."""
    ext = os.path.splitext(uploaded_file.name)[1].lower()
    try:
        if ext in ALLOWED_IMAGE_EXTENSIONS:
            validate_image_file(uploaded_file)
            pos = uploaded_file.tell()
            raw = uploaded_file.read()
            uploaded_file.seek(pos)
            with Image.open(BytesIO(raw)) as img:
                width, height = img.size
            return PostMedia.TYPE_IMAGE, width, height

        if ext in ALLOWED_VIDEO_EXTENSIONS:
            validate_video_file(uploaded_file)
            return PostMedia.TYPE_VIDEO, None, None
    except DjangoValidationError as exc:
        raise exceptions.ValidationError({'media': exc.messages}) from exc

    raise exceptions.ValidationError({'media': [f'Unsupported media extension "{ext}".']})


@transaction.atomic
def create_post(
    *,
    user,
    content: str = '',
    media_files: list | None = None,
    location: str = '',
    visibility: str = Post.VISIBILITY_PUBLIC,
    allow_comments: bool = True,
    hashtags_input: str = '',
    community=None,
) -> Post:
    """Create a text, image, video, or multi-media post."""
    from apps.moderation.enforcement import assert_user_can_post
    assert_user_can_post(user)

    cleaned_content = content.strip()
    media_files = media_files or []

    if not cleaned_content and not media_files:
        raise exceptions.ValidationError(
            {'content': ['Post content or at least one media file is required.']}
        )

    validated = []
    for file_obj in media_files:
        media_type, width, height = _validate_and_inspect_media(file_obj)
        validated.append((file_obj, media_type, width, height))

    if not validated:
        post_type = Post.TYPE_TEXT
    else:
        types = {mt for _, mt, _, _ in validated}
        if types == {PostMedia.TYPE_IMAGE}:
            post_type = Post.TYPE_IMAGE
        elif types == {PostMedia.TYPE_VIDEO}:
            post_type = Post.TYPE_VIDEO
        else:
            post_type = Post.TYPE_MIXED

    post = Post.objects.create(
        user=user,
        community=community,
        content=cleaned_content,
        location=location.strip(),
        visibility=visibility,
        post_type=post_type,
        allow_comments=allow_comments,
        published_at=timezone.now(),
    )

    storage = get_media_storage()
    media_objs = []
    for idx, (file_obj, media_type, width, height) in enumerate(validated):
        path = build_media_upload_path(f'posts/{media_type}s', file_obj.name)
        saved_path = storage.save(path, file_obj)
        media_objs.append(
            PostMedia(
                post=post,
                media_type=media_type,
                file=storage.url(saved_path),
                position=idx,
                width=width,
                height=height,
                file_size=file_obj.size,
            )
        )
    if media_objs:
        PostMedia.objects.bulk_create(media_objs)

    _sync_post_hashtags(post, f'{cleaned_content} {hashtags_input}')
    _sync_post_mentions(post, cleaned_content)
    UserProfile.objects.filter(user=user).update(posts_count=F('posts_count') + 1)

    logger.info('Created post id=%s user=%s type=%s', post.id, user.id, post_type)
    return post


@transaction.atomic
def update_post(*, post: Post, actor, data: dict) -> Post:
    """Update own post metadata, content, or media ordering."""
    if post.user_id != actor.id:
        raise exceptions.PermissionDenied('You can only edit your own posts.')

    updatable = {'content', 'location', 'visibility', 'allow_comments'}
    changed = []
    for field in updatable:
        if field in data:
            val = data[field].strip() if isinstance(data[field], str) else data[field]
            if field == 'content' and val != post.content:
                post.is_edited = True
                changed.append('is_edited')
            setattr(post, field, val)
            changed.append(field)

    if changed:
        post.save(update_fields=[*set(changed), 'updated_at'])

    if 'content' in data or 'hashtags_input' in data:
        _sync_post_hashtags(post, f"{post.content} {data.get('hashtags_input', '')}")
    if 'content' in data:
        _sync_post_mentions(post, post.content)

    if 'media_order' in data:
        media_ids = [str(mid) for mid in data['media_order']]
        existing = {str(m.id): m for m in post.media.all()}
        if set(media_ids) != set(existing.keys()):
            raise exceptions.ValidationError(
                {'media_order': ['media_order must contain all media IDs belonging to this post.']}
            )
        for pos, mid in enumerate(media_ids):
            PostMedia.objects.filter(pk=mid, post=post).update(position=pos)

    return post


@transaction.atomic
def delete_post(*, post: Post, actor) -> None:
    """Soft-delete own post, remove managed media files, and decrement posts_count."""
    if post.user_id != actor.id:
        raise exceptions.PermissionDenied('You can only delete your own posts.')

    for m in post.media.all():
        _delete_local_media_if_managed(m.file)
        _delete_local_media_if_managed(m.thumbnail)

    _sync_post_hashtags(post, '')
    post.mentions.all().delete()
    post.is_deleted = True
    post.save(update_fields=['is_deleted', 'updated_at'])
    UserProfile.objects.filter(user=actor, posts_count__gt=0).update(
        posts_count=F('posts_count') - 1
    )


@transaction.atomic
def like_post(*, post: Post, user) -> bool:
    """Like a post idempotently."""
    try:
        _, created = PostLike.objects.get_or_create(post=post, user=user)
    except IntegrityError:
        return False
    if created:
        Post.objects.filter(pk=post.pk).update(likes_count=F('likes_count') + 1)
        from apps.notifications.models import Notification
        from apps.notifications.services import notify_safe
        notify_safe(
            recipient=post.user,
            actor=user,
            notification_type=Notification.TYPE_POST_LIKE,
            target_type='post',
            target_id=post.id,
            text='liked your post.',
            preview=post.content[:120],
            target_path=f'/?post={post.id}',
        )
    return created


@transaction.atomic
def unlike_post(*, post: Post, user) -> bool:
    """Unlike a post."""
    deleted, _ = PostLike.objects.filter(post=post, user=user).delete()
    if deleted:
        Post.objects.filter(pk=post.pk, likes_count__gt=0).update(likes_count=F('likes_count') - 1)
    return bool(deleted)


@transaction.atomic
def save_post(*, post: Post, user) -> bool:
    """Bookmark a post idempotently."""
    try:
        _, created = PostSave.objects.get_or_create(post=post, user=user)
    except IntegrityError:
        return False
    if created:
        Post.objects.filter(pk=post.pk).update(saves_count=F('saves_count') + 1)
    return created


@transaction.atomic
def unsave_post(*, post: Post, user) -> bool:
    """Remove a post bookmark."""
    deleted, _ = PostSave.objects.filter(post=post, user=user).delete()
    if deleted:
        Post.objects.filter(pk=post.pk, saves_count__gt=0).update(saves_count=F('saves_count') - 1)
    return bool(deleted)


@transaction.atomic
def record_post_share(*, post: Post, user=None) -> int:
    """Record a post share event and return updated shares_count."""
    PostShare.objects.create(post=post, user=user if (user and user.is_authenticated) else None)
    Post.objects.filter(pk=post.pk).update(shares_count=F('shares_count') + 1)
    post.refresh_from_db(fields=['shares_count'])
    return post.shares_count


@transaction.atomic
def add_post_comment(*, post: Post, user, content: str, parent_comment_id=None) -> PostComment:
    """Add a comment or reply on a post if comments are enabled."""
    from apps.moderation.enforcement import assert_user_can_comment
    assert_user_can_comment(user)

    if not post.allow_comments:
        raise exceptions.PermissionDenied('Comments are disabled for this post.')

    cleaned = content.strip()
    if not cleaned:
        raise exceptions.ValidationError({'content': ['Comment content cannot be empty.']})

    parent = None
    if parent_comment_id:
        parent = PostComment.objects.filter(
            id=parent_comment_id,
            post=post,
            is_deleted=False,
        ).first()
        if parent is None:
            raise exceptions.ValidationError(
                {'parent_comment': ['Parent comment not found on this post.']}
            )

    comment = PostComment.objects.create(
        post=post,
        user=user,
        parent_comment=parent,
        content=cleaned,
    )
    Post.objects.filter(pk=post.pk).update(comments_count=F('comments_count') + 1)
    from apps.notifications.models import Notification
    from apps.notifications.services import notify_safe
    if parent is not None:
        notify_safe(
            recipient=parent.user,
            actor=user,
            notification_type=Notification.TYPE_POST_COMMENT_REPLY,
            target_type='post',
            target_id=post.id,
            text='replied to your comment:',
            preview=cleaned[:120],
            target_path=f'/?post={post.id}',
        )
    else:
        notify_safe(
            recipient=post.user,
            actor=user,
            notification_type=Notification.TYPE_POST_COMMENT,
            target_type='post',
            target_id=post.id,
            text='commented on your post:',
            preview=cleaned[:120],
            target_path=f'/?post={post.id}',
        )
    return comment


@transaction.atomic
def edit_post_comment(*, comment: PostComment, actor, content: str) -> PostComment:
    """Edit own post comment."""
    if comment.user_id != actor.id:
        raise exceptions.PermissionDenied('You can only edit your own comments.')

    cleaned = content.strip()
    if not cleaned:
        raise exceptions.ValidationError({'content': ['Comment content cannot be empty.']})

    comment.content = cleaned
    comment.is_edited = True
    comment.save(update_fields=['content', 'is_edited', 'updated_at'])
    return comment


@transaction.atomic
def delete_post_comment(*, comment: PostComment, actor) -> None:
    """Soft-delete a post comment (comment author or post owner)."""
    if comment.user_id != actor.id and comment.post.user_id != actor.id:
        raise exceptions.PermissionDenied('You do not have permission to delete this comment.')

    if not comment.is_deleted:
        comment.is_deleted = True
        comment.save(update_fields=['is_deleted', 'updated_at'])
        Post.objects.filter(pk=comment.post_id, comments_count__gt=0).update(
            comments_count=F('comments_count') - 1
        )
