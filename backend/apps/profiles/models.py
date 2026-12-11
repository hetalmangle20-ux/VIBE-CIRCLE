from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class UserProfile(BaseModel):
    """
    Extended social profile data linked 1:1 to accounts.User.

    Core identity fields (email, username, display_name, bio, avatar_url) live on
    accounts.User and are not duplicated here.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile',
    )
    cover_image_url = models.CharField(max_length=500, blank=True, default='')
    website = models.URLField(max_length=300, blank=True, default='')
    location = models.CharField(max_length=100, blank=True, default='')
    role_title = models.CharField(max_length=60, blank=True, default='')

    is_verified = models.BooleanField(default=False, db_index=True)
    is_private = models.BooleanField(default=False, db_index=True)
    is_online = models.BooleanField(default=False)
    show_activity_status = models.BooleanField(default=True)

    followers_count = models.PositiveIntegerField(default=0)
    following_count = models.PositiveIntegerField(default=0)
    posts_count = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'profiles_user_profile'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['is_private', 'is_verified'], name='idx_profile_priv_verif'),
        ]

    def __str__(self) -> str:
        return f'Profile({self.user.username})'
