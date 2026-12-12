from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class Story(BaseModel):
    """Ephemeral 24-hour image or video story."""

    TYPE_IMAGE = 'image'
    TYPE_VIDEO = 'video'
    TYPE_CHOICES = [
        (TYPE_IMAGE, 'Image'),
        (TYPE_VIDEO, 'Video'),
    ]

    VISIBILITY_PUBLIC = 'public'
    VISIBILITY_FOLLOWERS = 'followers'
    VISIBILITY_PRIVATE = 'private'
    VISIBILITY_CHOICES = [
        (VISIBILITY_PUBLIC, 'Public'),
        (VISIBILITY_FOLLOWERS, 'Followers'),
        (VISIBILITY_PRIVATE, 'Private'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='stories',
    )
    media_type = models.CharField(max_length=10, choices=TYPE_CHOICES, default=TYPE_IMAGE)
    media_file = models.CharField(max_length=500)
    thumbnail = models.CharField(max_length=500, blank=True, default='')
    caption = models.CharField(max_length=300, blank=True, default='')
    visibility = models.CharField(
        max_length=12,
        choices=VISIBILITY_CHOICES,
        default=VISIBILITY_PUBLIC,
        db_index=True,
    )
    allow_replies = models.BooleanField(default=True)
    expires_at = models.DateTimeField(db_index=True)
    is_deleted = models.BooleanField(default=False, db_index=True)
    views_count = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'stories_story'
        ordering = ['created_at']
        indexes = [
            models.Index(
                fields=['is_deleted', 'expires_at', 'visibility'],
                name='idx_story_active_feed',
            ),
            models.Index(fields=['user', 'is_deleted', 'expires_at'], name='idx_story_user_active'),
        ]

    def __str__(self) -> str:
        return f'Story({self.id}, user={self.user_id})'


class StoryView(BaseModel):
    """Tracks unique views per user on a story."""

    story = models.ForeignKey(Story, on_delete=models.CASCADE, related_name='views')
    viewer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='story_views',
    )
    viewed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'stories_story_view'
        ordering = ['-viewed_at']
        constraints = [
            models.UniqueConstraint(fields=['story', 'viewer'], name='uq_story_view_story_viewer'),
        ]


class StoryReaction(BaseModel):
    """Tracks emoji reactions on a story (one active reaction per user)."""

    story = models.ForeignKey(Story, on_delete=models.CASCADE, related_name='reactions')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='story_reactions',
    )
    emoji = models.CharField(max_length=16)

    class Meta:
        db_table = 'stories_story_reaction'
        constraints = [
            models.UniqueConstraint(fields=['story', 'user'], name='uq_story_react_story_user'),
        ]


class StoryReply(BaseModel):
    """Tracks text replies sent to a story."""

    story = models.ForeignKey(Story, on_delete=models.CASCADE, related_name='replies')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='story_replies',
    )
    content = models.TextField()

    class Meta:
        db_table = 'stories_story_reply'
        ordering = ['created_at']


class StoryHighlight(BaseModel):
    """Profile story highlight collection (persists beyond 24h story expiry)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='story_highlights',
    )
    title = models.CharField(max_length=60)
    cover_image = models.CharField(max_length=500, blank=True, default='')

    class Meta:
        db_table = 'stories_story_highlight'
        ordering = ['-created_at']


class StoryHighlightItem(BaseModel):
    """Ordered link between a StoryHighlight and a Story."""

    highlight = models.ForeignKey(
        StoryHighlight,
        on_delete=models.CASCADE,
        related_name='items',
    )
    story = models.ForeignKey(
        Story,
        on_delete=models.CASCADE,
        related_name='highlight_items',
    )
    position = models.PositiveSmallIntegerField(default=0)

    class Meta:
        db_table = 'stories_story_highlight_item'
        ordering = ['position', 'created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['highlight', 'story'],
                name='uq_story_hl_item_hl_story',
            ),
        ]
