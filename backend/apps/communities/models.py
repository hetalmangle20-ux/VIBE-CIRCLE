from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class Community(BaseModel):
    """Represents a user-created public or private community."""

    PRIVACY_PUBLIC = 'public'
    PRIVACY_PRIVATE = 'private'
    PRIVACY_CHOICES = [
        (PRIVACY_PUBLIC, 'Public'),
        (PRIVACY_PRIVATE, 'Private'),
    ]

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='owned_communities',
    )
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True, db_index=True)
    description = models.TextField(blank=True, default='')
    avatar = models.CharField(max_length=500, blank=True, default='')
    cover_image = models.CharField(max_length=500, blank=True, default='')
    privacy = models.CharField(
        max_length=12,
        choices=PRIVACY_CHOICES,
        default=PRIVACY_PUBLIC,
        db_index=True,
    )
    category = models.CharField(max_length=60, blank=True, default='', db_index=True)
    rules = models.JSONField(default=list, blank=True)

    member_count = models.PositiveIntegerField(default=1)
    posts_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = 'communities_community'
        ordering = ['-member_count', '-created_at']
        indexes = [
            models.Index(fields=['privacy', 'is_active'], name='idx_comm_priv_active'),
            models.Index(fields=['category', 'is_active'], name='idx_comm_cat_active'),
        ]

    def __str__(self) -> str:
        return f'{self.name} ({self.slug})'


class CommunityMember(BaseModel):
    """Tracks membership, role, and ban status in a community."""

    ROLE_OWNER = 'owner'
    ROLE_ADMIN = 'admin'
    ROLE_MODERATOR = 'moderator'
    ROLE_MEMBER = 'member'
    ROLE_CHOICES = [
        (ROLE_OWNER, 'Owner'),
        (ROLE_ADMIN, 'Admin'),
        (ROLE_MODERATOR, 'Moderator'),
        (ROLE_MEMBER, 'Member'),
    ]

    STATUS_ACTIVE = 'active'
    STATUS_BANNED = 'banned'
    STATUS_CHOICES = [
        (STATUS_ACTIVE, 'Active'),
        (STATUS_BANNED, 'Banned'),
    ]

    community = models.ForeignKey(
        Community,
        on_delete=models.CASCADE,
        related_name='members',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='community_memberships',
    )
    role = models.CharField(max_length=12, choices=ROLE_CHOICES, default=ROLE_MEMBER)
    status = models.CharField(
        max_length=12,
        choices=STATUS_CHOICES,
        default=STATUS_ACTIVE,
        db_index=True,
    )
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'communities_community_member'
        constraints = [
            models.UniqueConstraint(
                fields=['community', 'user'],
                name='uq_comm_member_pair',
            ),
        ]
        indexes = [
            models.Index(fields=['community', 'status', 'role'], name='idx_comm_member_role'),
        ]

    def __str__(self) -> str:
        return f'Member({self.community_id}, {self.user_id}, {self.role})'


class CommunityJoinRequest(BaseModel):
    """Tracks membership requests for private communities."""

    STATUS_PENDING = 'pending'
    STATUS_APPROVED = 'approved'
    STATUS_REJECTED = 'rejected'
    STATUS_CHOICES = [
        (STATUS_PENDING, 'Pending'),
        (STATUS_APPROVED, 'Approved'),
        (STATUS_REJECTED, 'Rejected'),
    ]

    community = models.ForeignKey(
        Community,
        on_delete=models.CASCADE,
        related_name='join_requests',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='community_join_requests',
    )
    status = models.CharField(
        max_length=12,
        choices=STATUS_CHOICES,
        default=STATUS_PENDING,
        db_index=True,
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_community_requests',
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'communities_community_join_request'
        constraints = [
            models.UniqueConstraint(
                fields=['community', 'user'],
                name='uq_comm_join_req_pair',
            ),
        ]
        indexes = [
            models.Index(fields=['community', 'status'], name='idx_comm_req_status'),
        ]
