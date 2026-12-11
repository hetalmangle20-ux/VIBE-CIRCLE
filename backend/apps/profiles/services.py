import logging
from urllib.parse import urlparse

from django.conf import settings
from django.db import transaction

from apps.core.storage import (
    build_media_upload_path,
    get_media_storage,
    validate_image_file,
)
from apps.profiles.models import UserProfile
from apps.profiles.selectors import get_or_create_profile

logger = logging.getLogger('vibe_circle')

USER_UPDATABLE_FIELDS = {'display_name', 'username', 'bio'}
PROFILE_UPDATABLE_FIELDS = {
    'website',
    'location',
    'role_title',
    'is_private',
    'show_activity_status',
}


def _delete_local_media_if_managed(media_url: str) -> None:
    """Delete a previously uploaded file if it resides in configured local media storage."""
    if not media_url:
        return
    media_prefix = settings.MEDIA_URL.rstrip('/') + '/'
    parsed_path = urlparse(media_url).path
    if not parsed_path.startswith(media_prefix):
        return
    relative_path = parsed_path[len(media_prefix):]
    storage = get_media_storage()
    if relative_path and storage.exists(relative_path):
        storage.delete(relative_path)


def compute_profile_completeness(user, profile: UserProfile) -> dict:
    """Compute profile completeness percentage and list of missing optional fields."""
    checks = [
        ('display_name', bool(user.display_name.strip())),
        ('bio', bool(user.bio.strip())),
        ('avatar', bool(user.avatar_url.strip())),
        ('cover_image', bool(profile.cover_image_url.strip())),
        ('location', bool(profile.location.strip())),
        ('website', bool(profile.website.strip())),
    ]
    completed = sum(1 for _, ok in checks if ok)
    missing = [name for name, ok in checks if not ok]
    percentage = round((completed / len(checks)) * 100)
    return {
        'percentage': percentage,
        'completed_fields': completed,
        'total_fields': len(checks),
        'missing_fields': missing,
    }


@transaction.atomic
def update_own_profile(*, user, data: dict) -> UserProfile:
    """Update the authenticated user's core identity and extended profile fields."""
    profile = get_or_create_profile(user)

    user_changed = []
    for field in USER_UPDATABLE_FIELDS:
        if field in data:
            setattr(user, field, data[field])
            user_changed.append(field)

    if user_changed:
        user.save(update_fields=[*user_changed, 'updated_at'])
    profile.user = user

    profile_changed = []
    for field in PROFILE_UPDATABLE_FIELDS:
        if field in data:
            setattr(profile, field, data[field])
            profile_changed.append(field)

    if profile_changed:
        profile.save(update_fields=[*profile_changed, 'updated_at'])

    return profile


@transaction.atomic
def upload_profile_avatar(*, user, uploaded_file) -> UserProfile:
    """Validate and store a new avatar image for the authenticated user."""
    validate_image_file(uploaded_file)
    storage = get_media_storage()
    path = build_media_upload_path('avatars', uploaded_file.name)
    saved_path = storage.save(path, uploaded_file)
    new_url = storage.url(saved_path)

    old_url = user.avatar_url
    user.avatar_url = new_url
    user.save(update_fields=['avatar_url', 'updated_at'])
    _delete_local_media_if_managed(old_url)

    logger.info('Updated avatar for user id=%s', user.id)
    return get_or_create_profile(user)


@transaction.atomic
def remove_profile_avatar(*, user) -> UserProfile:
    """Remove the authenticated user's avatar and delete managed file if present."""
    old_url = user.avatar_url
    if old_url:
        user.avatar_url = ''
        user.save(update_fields=['avatar_url', 'updated_at'])
        _delete_local_media_if_managed(old_url)
    return get_or_create_profile(user)


@transaction.atomic
def upload_profile_cover(*, user, uploaded_file) -> UserProfile:
    """Validate and store a new cover image for the authenticated user's profile."""
    validate_image_file(uploaded_file)
    profile = get_or_create_profile(user)

    storage = get_media_storage()
    path = build_media_upload_path('covers', uploaded_file.name)
    saved_path = storage.save(path, uploaded_file)
    new_url = storage.url(saved_path)

    old_url = profile.cover_image_url
    profile.cover_image_url = new_url
    profile.save(update_fields=['cover_image_url', 'updated_at'])
    _delete_local_media_if_managed(old_url)

    logger.info('Updated cover image for user id=%s', user.id)
    return profile


@transaction.atomic
def remove_profile_cover(*, user) -> UserProfile:
    """Remove the authenticated user's cover image and delete managed file if present."""
    profile = get_or_create_profile(user)
    old_url = profile.cover_image_url
    if old_url:
        profile.cover_image_url = ''
        profile.save(update_fields=['cover_image_url', 'updated_at'])
        _delete_local_media_if_managed(old_url)
    return profile
