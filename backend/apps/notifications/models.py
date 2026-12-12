from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class Notification(BaseModel):
    """Centralized user notification record."""

    TYPE_FOLLOW = 'follow'
    TYPE_FOLLOW_REQUEST = 'follow_request'
    TYPE_FOLLOW_REQUEST_ACCEPTED = 'follow_request_accepted'
    TYPE_POST_LIKE = 'post_like'
    TYPE_POST_COMMENT = 'post_comment'
    TYPE_POST_COMMENT_REPLY = 'post_comment_reply'
    TYPE_POST_MENTION = 'post_mention'
    TYPE_REEL_LIKE = 'reel_like'
    TYPE_REEL_COMMENT = 'reel_comment'
    TYPE_STORY_REACTION = 'story_reaction'
    TYPE_STORY_REPLY = 'story_reply'
    TYPE_MESSAGE = 'message'
    TYPE_COMMUNITY_JOIN_REQUEST = 'community_join_request'
    TYPE_COMMUNITY_APPROVED = 'community_membership_approved'

    TYPE_CHOICES = [
        (TYPE_FOLLOW, 'Follow'),
        (TYPE_FOLLOW_REQUEST, 'Follow Request'),
        (TYPE_FOLLOW_REQUEST_ACCEPTED, 'Follow Request Accepted'),
        (TYPE_POST_LIKE, 'Post Like'),
        (TYPE_POST_COMMENT, 'Post Comment'),
        (TYPE_POST_COMMENT_REPLY, 'Post Comment Reply'),
        (TYPE_POST_MENTION, 'Post Mention'),
        (TYPE_REEL_LIKE, 'Reel Like'),
        (TYPE_REEL_COMMENT, 'Reel Comment'),
        (TYPE_STORY_REACTION, 'Story Reaction'),
        (TYPE_STORY_REPLY, 'Story Reply'),
        (TYPE_MESSAGE, 'Direct Message'),
        (TYPE_COMMUNITY_JOIN_REQUEST, 'Community Join Request'),
        (TYPE_COMMUNITY_APPROVED, 'Community Membership Approved'),
    ]

    CATEGORY_LIKES = 'likes'
    CATEGORY_COMMENTS = 'comments'
    CATEGORY_FOLLOWS = 'follows'
    CATEGORY_MESSAGES = 'messages'
    CATEGORY_COMMUNITIES = 'communities'
    CATEGORY_CHOICES = [
        (CATEGORY_LIKES, 'Likes'),
        (CATEGORY_COMMENTS, 'Comments'),
        (CATEGORY_FOLLOWS, 'Follows'),
        (CATEGORY_MESSAGES, 'Messages'),
        (CATEGORY_COMMUNITIES, 'Communities'),
    ]

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='acted_notifications',
    )
    notification_type = models.CharField(max_length=40, choices=TYPE_CHOICES, db_index=True)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, db_index=True)
    target_type = models.CharField(max_length=40, blank=True, default='')
    target_id = models.UUIDField(null=True, blank=True)
    text = models.CharField(max_length=255)
    preview = models.CharField(max_length=255, blank=True, default='')
    target_path = models.CharField(max_length=255, blank=True, default='')

    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'notifications_notification'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['recipient', 'created_at'], name='idx_notif_recip_created'),
            models.Index(fields=['recipient', 'is_read'], name='idx_notif_recip_read'),
            models.Index(fields=['target_type', 'target_id'], name='idx_notif_target'),
        ]

    def __str__(self) -> str:
        return f'Notification({self.notification_type} -> {self.recipient_id})'


class NotificationPreference(BaseModel):
    """Per-user notification delivery preferences matching SettingsPage."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notification_preferences',
    )
    likes = models.BooleanField(default=True)
    comments = models.BooleanField(default=True)
    mentions = models.BooleanField(default=True)
    follows = models.BooleanField(default=True)
    messages = models.BooleanField(default=True)
    communities = models.BooleanField(default=True)
    email_digest = models.BooleanField(default=False)

    class Meta:
        db_table = 'notifications_notification_preference'

    def __str__(self) -> str:
        return f'NotificationPreference({self.user_id})'
