from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class PostHashtag(BaseModel):
    """Normalized hashtag used for post discovery and filtering."""

    name = models.CharField(max_length=64, unique=True, db_index=True)
    posts_count = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'posts_hashtag'
        ordering = ['-posts_count', 'name']

    def __str__(self) -> str:
        return f'#{self.name}'


class Post(BaseModel):
    """Represents a user-published text, image, video, or mixed media post."""

    VISIBILITY_PUBLIC = 'public'
    VISIBILITY_FOLLOWERS = 'followers'
    VISIBILITY_PRIVATE = 'private'
    VISIBILITY_CHOICES = [
        (VISIBILITY_PUBLIC, 'Public'),
        (VISIBILITY_FOLLOWERS, 'Followers'),
        (VISIBILITY_PRIVATE, 'Private'),
    ]

    TYPE_TEXT = 'text'
    TYPE_IMAGE = 'image'
    TYPE_VIDEO = 'video'
    TYPE_MIXED = 'mixed'
    TYPE_CHOICES = [
        (TYPE_TEXT, 'Text'),
        (TYPE_IMAGE, 'Image'),
        (TYPE_VIDEO, 'Video'),
        (TYPE_MIXED, 'Mixed'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='posts',
    )
    community = models.ForeignKey(
        'communities.Community',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='posts',
    )
    content = models.TextField(blank=True, default='')
    location = models.CharField(max_length=120, blank=True, default='')
    visibility = models.CharField(
        max_length=12,
        choices=VISIBILITY_CHOICES,
        default=VISIBILITY_PUBLIC,
        db_index=True,
    )
    post_type = models.CharField(
        max_length=10,
        choices=TYPE_CHOICES,
        default=TYPE_TEXT,
        db_index=True,
    )
    allow_comments = models.BooleanField(default=True)
    is_edited = models.BooleanField(default=False)
    is_deleted = models.BooleanField(default=False, db_index=True)

    hashtags = models.ManyToManyField(PostHashtag, related_name='posts', blank=True)

    likes_count = models.PositiveIntegerField(default=0)
    comments_count = models.PositiveIntegerField(default=0)
    shares_count = models.PositiveIntegerField(default=0)
    saves_count = models.PositiveIntegerField(default=0)

    published_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = 'posts_post'
        ordering = ['-published_at', '-created_at']
        indexes = [
            models.Index(
                fields=['visibility', 'is_deleted', 'published_at'],
                name='idx_post_feed_query',
            ),
            models.Index(fields=['user', 'is_deleted', 'created_at'], name='idx_post_user_list'),
        ]

    def __str__(self) -> str:
        return f'Post({self.id}, user={self.user_id})'


class PostMedia(BaseModel):
    """Ordered image or video attachment belonging to a post."""

    TYPE_IMAGE = 'image'
    TYPE_VIDEO = 'video'
    TYPE_CHOICES = [
        (TYPE_IMAGE, 'Image'),
        (TYPE_VIDEO, 'Video'),
    ]

    ASPECT_SQUARE = 'square'
    ASPECT_PORTRAIT = 'portrait'
    ASPECT_LANDSCAPE = 'landscape'
    ASPECT_CHOICES = [
        (ASPECT_SQUARE, 'Square'),
        (ASPECT_PORTRAIT, 'Portrait'),
        (ASPECT_LANDSCAPE, 'Landscape'),
    ]

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='media')
    media_type = models.CharField(max_length=10, choices=TYPE_CHOICES)
    file = models.CharField(max_length=500)
    thumbnail = models.CharField(max_length=500, blank=True, default='')
    alt_text = models.CharField(max_length=255, blank=True, default='')
    aspect_ratio = models.CharField(max_length=12, choices=ASPECT_CHOICES, default=ASPECT_SQUARE)
    position = models.PositiveSmallIntegerField(default=0)
    width = models.PositiveIntegerField(null=True, blank=True)
    height = models.PositiveIntegerField(null=True, blank=True)
    file_size = models.PositiveBigIntegerField(default=0)

    class Meta:
        db_table = 'posts_post_media'
        ordering = ['position', 'created_at']
        indexes = [
            models.Index(fields=['post', 'position'], name='idx_post_media_order'),
        ]


class PostLike(BaseModel):
    """Tracks user likes on posts."""

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='likes')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='post_likes',
    )

    class Meta:
        db_table = 'posts_post_like'
        constraints = [
            models.UniqueConstraint(fields=['post', 'user'], name='uq_post_like_post_user'),
        ]


class PostComment(BaseModel):
    """Tracks comments and nested replies on posts."""

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='post_comments',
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
    is_edited = models.BooleanField(default=False)
    is_deleted = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = 'posts_post_comment'
        ordering = ['created_at']
        indexes = [
            models.Index(fields=['post', 'parent_comment', 'is_deleted'], name='idx_post_comment_tree'),
        ]


class PostSave(BaseModel):
    """Tracks bookmarked/saved posts per user."""

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='saves')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='post_saves',
    )

    class Meta:
        db_table = 'posts_post_save'
        constraints = [
            models.UniqueConstraint(fields=['post', 'user'], name='uq_post_save_post_user'),
        ]


class PostShare(BaseModel):
    """Tracks post share events."""

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='shares')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='post_shares',
    )

    class Meta:
        db_table = 'posts_post_share'


class PostMention(BaseModel):
    """Tracks @username mentions extracted from post content."""

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name='mentions')
    mentioned_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='post_mentions',
    )

    class Meta:
        db_table = 'posts_post_mention'
        constraints = [
            models.UniqueConstraint(fields=['post', 'mentioned_user'], name='uq_post_mention_user'),
        ]
