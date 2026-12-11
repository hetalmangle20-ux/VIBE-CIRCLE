from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class Report(BaseModel):
    """User-submitted report targeting a user or platform content item."""

    TARGET_USER = 'user'
    TARGET_POST = 'post'
    TARGET_REEL = 'reel'
    TARGET_STORY = 'story'
    TARGET_POST_COMMENT = 'post_comment'
    TARGET_REEL_COMMENT = 'reel_comment'
    TARGET_MESSAGE = 'message'
    TARGET_COMMUNITY = 'community'
    TARGET_CHOICES = [
        (TARGET_USER, 'User'),
        (TARGET_POST, 'Post'),
        (TARGET_REEL, 'Reel'),
        (TARGET_STORY, 'Story'),
        (TARGET_POST_COMMENT, 'Post Comment'),
        (TARGET_REEL_COMMENT, 'Reel Comment'),
        (TARGET_MESSAGE, 'Message'),
        (TARGET_COMMUNITY, 'Community'),
    ]

    REASON_SPAM = 'spam'
    REASON_HARASSMENT = 'harassment'
    REASON_HATE_SPEECH = 'hate_speech'
    REASON_VIOLENCE = 'violence'
    REASON_NUDITY = 'nudity_or_sexual_content'
    REASON_IMPERSONATION = 'impersonation'
    REASON_MISINFORMATION = 'misinformation'
    REASON_IP = 'intellectual_property'
    REASON_SCAM = 'scam_or_fraud'
    REASON_OTHER = 'other'
    REASON_CHOICES = [
        (REASON_SPAM, 'Spam'),
        (REASON_HARASSMENT, 'Harassment'),
        (REASON_HATE_SPEECH, 'Hate Speech'),
        (REASON_VIOLENCE, 'Violence'),
        (REASON_NUDITY, 'Nudity or Sexual Content'),
        (REASON_IMPERSONATION, 'Impersonation'),
        (REASON_MISINFORMATION, 'Misinformation'),
        (REASON_IP, 'Intellectual Property'),
        (REASON_SCAM, 'Scam or Fraud'),
        (REASON_OTHER, 'Other'),
    ]

    STATUS_PENDING = 'pending'
    STATUS_REVIEWING = 'reviewing'
    STATUS_ACTION_TAKEN = 'action_taken'
    STATUS_DISMISSED = 'dismissed'
    STATUS_ESCALATED = 'escalated'
    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending'),
        (STATUS_REVIEWING, 'Reviewing'),
        (STATUS_ACTION_TAKEN, 'Action Taken'),
        (STATUS_DISMISSED, 'Dismissed'),
        (STATUS_ESCALATED, 'Escalated'),
    ]

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='submitted_reports',
    )
    reported_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reports_received',
    )
    target_type = models.CharField(max_length=24, choices=TARGET_CHOICES, db_index=True)
    target_id = models.UUIDField(db_index=True)
    reason = models.CharField(max_length=32, choices=REASON_CHOICES, db_index=True)
    description = models.TextField(blank=True, default='')

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_PENDING,
        db_index=True,
    )
    assigned_moderator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_reports',
    )
    moderator_notes = models.TextField(blank=True, default='')
    resolution_details = models.TextField(blank=True, default='')
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'moderation_report'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'created_at'], name='idx_mod_report_status'),
            models.Index(fields=['target_type', 'target_id'], name='idx_mod_report_target'),
            models.Index(fields=['reporter', 'created_at'], name='idx_mod_report_reporter'),
            models.Index(fields=['assigned_moderator', 'status'], name='idx_mod_report_mod'),
        ]

    def __str__(self) -> str:
        return f'Report({self.target_type}:{self.target_id}, {self.status})'


class ModerationAction(BaseModel):
    """Immutable audit log of moderation actions issued by moderators/admins."""

    ACTION_WARNING = 'warning'
    ACTION_CONTENT_HIDDEN = 'content_hidden'
    ACTION_CONTENT_REMOVED = 'content_removed'
    ACTION_CONTENT_RESTORED = 'content_restored'
    ACTION_USER_RESTRICTED = 'user_restricted'
    ACTION_USER_SUSPENDED = 'user_suspended'
    ACTION_USER_BANNED = 'user_banned'
    ACTION_COMMUNITY_RESTRICTED = 'community_restricted'
    ACTION_ACCOUNT_REINSTATED = 'account_reinstated'

    ACTION_CHOICES = [
        (ACTION_WARNING, 'Warning Issued'),
        (ACTION_CONTENT_HIDDEN, 'Content Hidden'),
        (ACTION_CONTENT_REMOVED, 'Content Removed'),
        (ACTION_CONTENT_RESTORED, 'Content Restored'),
        (ACTION_USER_RESTRICTED, 'User Temporarily Restricted'),
        (ACTION_USER_SUSPENDED, 'User Suspended'),
        (ACTION_USER_BANNED, 'User Permanently Banned'),
        (ACTION_COMMUNITY_RESTRICTED, 'Community Restricted'),
        (ACTION_ACCOUNT_REINSTATED, 'Account Reinstated'),
    ]

    target_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='moderation_actions',
    )
    moderator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='issued_moderation_actions',
    )
    related_report = models.ForeignKey(
        Report,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='actions',
    )
    target_type = models.CharField(max_length=24, blank=True, default='')
    target_id = models.UUIDField(null=True, blank=True)
    action_type = models.CharField(max_length=32, choices=ACTION_CHOICES, db_index=True)
    reason = models.TextField()
    starts_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = 'moderation_action'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['target_user', 'is_active', 'expires_at'], name='idx_mod_action_user'),
            models.Index(fields=['action_type', 'created_at'], name='idx_mod_action_type'),
        ]

    def __str__(self) -> str:
        return f'ModerationAction({self.action_type} -> {self.target_user_id})'


class UserModerationState(BaseModel):
    """Current enforcement state for a user, checked on JWT auth and write actions."""

    STATE_ACTIVE = 'active'
    STATE_RESTRICTED = 'restricted'
    STATE_SUSPENDED = 'suspended'
    STATE_BANNED = 'banned'
    STATE_CHOICES = [
        (STATE_ACTIVE, 'Active'),
        (STATE_RESTRICTED, 'Restricted'),
        (STATE_SUSPENDED, 'Suspended'),
        (STATE_BANNED, 'Banned'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='moderation_state',
    )
    status = models.CharField(
        max_length=16,
        choices=STATE_CHOICES,
        default=STATE_ACTIVE,
        db_index=True,
    )
    restricted_until = models.DateTimeField(null=True, blank=True, db_index=True)
    can_post = models.BooleanField(default=True)
    can_comment = models.BooleanField(default=True)
    can_message = models.BooleanField(default=True)
    reason = models.CharField(max_length=255, blank=True, default='')

    class Meta:
        db_table = 'moderation_user_state'

    def __str__(self) -> str:
        return f'UserModerationState({self.user_id}, {self.status})'
