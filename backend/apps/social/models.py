from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class Follow(BaseModel):
    """Directed follow relationship: follower -> following."""

    follower = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='following_relations',
    )
    following = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='follower_relations',
    )

    class Meta:
        db_table = 'social_follow'
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(fields=['follower', 'following'], name='uq_social_follow_pair'),
        ]
        indexes = [
            models.Index(fields=['follower', 'created_at'], name='idx_follow_follower'),
            models.Index(fields=['following', 'created_at'], name='idx_follow_following'),
        ]

    def __str__(self) -> str:
        return f'Follow({self.follower_id} -> {self.following_id})'


class FollowRequest(BaseModel):
    """Follow request for private user accounts."""

    STATUS_PENDING = 'pending'
    STATUS_ACCEPTED = 'accepted'
    STATUS_REJECTED = 'rejected'
    STATUS_CANCELLED = 'cancelled'
    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending'),
        (STATUS_ACCEPTED, 'Accepted'),
        (STATUS_REJECTED, 'Rejected'),
        (STATUS_CANCELLED, 'Cancelled'),
    ]

    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_follow_requests',
    )
    requested_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='received_follow_requests',
    )
    status = models.CharField(
        max_length=12,
        choices=STATUS_CHOICES,
        default=STATUS_PENDING,
        db_index=True,
    )

    class Meta:
        db_table = 'social_follow_request'
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['requester', 'requested_user'],
                name='uq_social_follow_req_pair',
            ),
        ]
        indexes = [
            models.Index(fields=['requested_user', 'status'], name='idx_follow_req_incoming'),
            models.Index(fields=['requester', 'status'], name='idx_follow_req_outgoing'),
        ]

    def __str__(self) -> str:
        return f'FollowRequest({self.requester_id} -> {self.requested_user_id}, {self.status})'


class UserBlock(BaseModel):
    """User blocking relationship: blocker blocks blocked."""

    blocker = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='blocking_relations',
    )
    blocked = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='blocked_by_relations',
    )

    class Meta:
        db_table = 'social_user_block'
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(fields=['blocker', 'blocked'], name='uq_social_block_pair'),
        ]
        indexes = [
            models.Index(fields=['blocker'], name='idx_block_blocker'),
            models.Index(fields=['blocked'], name='idx_block_blocked'),
        ]

    def __str__(self) -> str:
        return f'Block({self.blocker_id} -> {self.blocked_id})'
