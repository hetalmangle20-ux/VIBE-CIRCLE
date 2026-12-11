from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class RecentSearch(BaseModel):
    """Stores private recent search terms for an authenticated user."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='recent_searches',
    )
    query = models.CharField(max_length=120)
    normalized_query = models.CharField(max_length=120, db_index=True)

    class Meta:
        db_table = 'search_recent_search'
        ordering = ['-updated_at']
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'normalized_query'],
                name='uq_search_recent_user_query',
            ),
        ]
        indexes = [
            models.Index(fields=['user', 'updated_at'], name='idx_search_recent_user_upd'),
        ]

    def __str__(self) -> str:
        return f'RecentSearch({self.user_id}, {self.query})'
