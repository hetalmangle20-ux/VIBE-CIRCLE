from django.db import transaction
from django.utils import timezone
from rest_framework import exceptions

from apps.search.models import RecentSearch
from apps.search.selectors import normalize_search_query

MAX_RECENT_SEARCHES_PER_USER = 20


@transaction.atomic
def save_recent_search(*, user, raw_query: str) -> RecentSearch:
    """Save or bump a recent search query for the authenticated user."""
    cleaned = normalize_search_query(raw_query)
    if not cleaned:
        raise exceptions.ValidationError({'query': ['Search query cannot be empty.']})

    normalized = cleaned.lower()
    obj, created = RecentSearch.objects.get_or_create(
        user=user,
        normalized_query=normalized,
        defaults={'query': cleaned},
    )
    if not created:
        obj.query = cleaned
        obj.updated_at = timezone.now()
        obj.save(update_fields=['query', 'updated_at'])

    # Prune oldest beyond MAX_RECENT_SEARCHES_PER_USER
    excess_ids = list(
        RecentSearch.objects.filter(user=user)
        .order_by('-updated_at')
        .values_list('id', flat=True)[MAX_RECENT_SEARCHES_PER_USER:]
    )
    if excess_ids:
        RecentSearch.objects.filter(id__in=excess_ids).delete()

    return obj


@transaction.atomic
def delete_recent_search(*, search_id, user) -> None:
    """Delete a single recent search belonging to user."""
    obj = RecentSearch.objects.filter(id=search_id).first()
    if obj is None:
        raise exceptions.NotFound('Recent search not found.')
    if obj.user_id != user.id:
        raise exceptions.PermissionDenied('You can only delete your own recent searches.')
    obj.delete()


@transaction.atomic
def clear_recent_searches(*, user) -> int:
    """Clear all recent searches for user."""
    deleted, _ = RecentSearch.objects.filter(user=user).delete()
    return deleted
