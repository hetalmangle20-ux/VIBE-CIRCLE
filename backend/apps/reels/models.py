from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class ReelHashtag(BaseModel):
    """Normalized hashtag used for reel discovery and filtering."""

    name = models.CharField(max_length=64, unique=True, db_index=True)
    reels_count = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'reels_hashtag'
        ordering = ['-reels_count', 'name']

    def __str__(self) -> str:
        return f'#{self.name}'


class Reel(BaseModel):
    """Represents a vertical short-form video reel."""

    VISIBILITY_PUBLIC = 'public'
    VISIBILITY_FOLLOWERS = 'followers'
    VISIBILITY_PRIVATE = 'private'
    VISIBILITY_CHOICES = [
        (VISIBILITY_PUBLIC, 'Public'),
        (VISIBILITY_FOLLOWERS, 'Followers'),
        (VISIBILITY_PRIVATE, 'Private'),
    ]

    STATUS_READY = 'ready'
    STATUS_PROCESSING = 'processing'
    STATUS_FAILED = 'failed'
    STATUS_CHOICES = [
        (STATUS_READY, 'Ready'),
        (STATUS_PROCESSING, 'Processing'),
        (STATUS_FAILED, 'Failed'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reels',
    )
    title = models.CharField(max_length=150, blank=True, default='')
    caption = models.TextField(blank=True, default='')
    audio_track = models.CharField(max_length=150, blank=True, default='')
    video_file = models.CharField(max_length=500)
    thumbnail = models.CharField(max_length=500, blank=True, default='')
    duration = models.PositiveIntegerField(default=0, help_text='Duration in seconds.')
    aspect_ratio = models.CharField(max_length=16, default='9:16')

    visibility = models.CharField(
        max_length=12,
        choices=VISIBILITY_CHOICES,
        default=VISIBILITY_PUBLIC,
        db_index=True,
    )
    processing_status = models.CharField(
        max_length=12,
        choices=STATUS_CHOICES,
        default=STATUS_READY,
        db_index=True,
    )
    allow_comments = models.BooleanField(default=True)
    is_deleted = models.BooleanField(default=False, db_index=True)

    hashtags = models.ManyToManyField(ReelHashtag, related_name='reels', blank=True)

    likes_count = models.PositiveIntegerField(default=0)
    comments_count = models.PositiveIntegerField(default=0)
    views_count = models.PositiveIntegerField(default=0)
    shares_count = models.PositiveIntegerField(default=0)
    saves_count = models.PositiveIntegerField(default=0)

    published_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = 'reels_reel'
        ordering = ['-published_at', '-created_at']
        indexes = [
            models.Index(
                fields=['visibility', 'processing_status', 'is_deleted', 'published_at'],
                name='idx_reel_feed_query',
            ),
            models.Index(fields=['user', 'is_deleted', 'created_at'], name='idx_reel_user_list'),
        ]

    def __str__(self) -> str:
        return f'Reel({self.id}, user={self.user_id})'


class ReelLike(BaseModel):
    """Tracks user likes on reels."""

    reel = models.ForeignKey(Reel, on_delete=models.CASCADE, related_name='likes')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reel_likes',
    )

    class Meta:
        db_table = 'reels_reel_like'
        constraints = [
            models.UniqueConstraint(fields=['reel', 'user'], name='uq_reel_like_reel_user'),
        ]


class ReelComment(BaseModel):
    """Tracks comments and nested replies on reels."""

    reel = models.ForeignKey(Reel, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reel_comments',
    )
    parent_comment = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='replies',
    )
    content = models.TextField()
    likes_count = models.PositiveIntegerField(default=0)
    is_deleted = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = 'reels_reel_comment'
        ordering = ['created_at']
        indexes = [
            models.Index(fields=['reel', 'parent_comment', 'is_deleted'], name='idx_reel_comment_tree'),
        ]


class ReelView(BaseModel):
    """Tracks deduplicated reel views."""

    reel = models.ForeignKey(Reel, on_delete=models.CASCADE, related_name='views')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reel_views',
    )
    viewer_key = models.CharField(max_length=64, db_index=True)
    watch_duration = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'reels_reel_view'
        indexes = [
            models.Index(fields=['reel', 'viewer_key', 'created_at'], name='idx_reel_view_dedup'),
        ]


class ReelSave(BaseModel):
    """Tracks bookmarked/saved reels per user."""

    reel = models.ForeignKey(Reel, on_delete=models.CASCADE, related_name='saves')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='reel_saves',
    )

    class Meta:
        db_table = 'reels_reel_save'
        constraints = [
            models.UniqueConstraint(fields=['reel', 'user'], name='uq_reel_save_reel_user'),
        ]


class ReelShare(BaseModel):
    """Tracks reel share events."""

    reel = models.ForeignKey(Reel, on_delete=models.CASCADE, related_name='shares')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reel_shares',
    )

    class Meta:
        db_table = 'reels_reel_share'
