# Stories Expiry & Storage Architecture

## 1. Backend-Enforced 24-Hour Expiry
- Every newly created `Story` receives `expires_at = timezone.now() + timedelta(hours=24)` on the server; client-supplied expiry values are ignored.
- All active story queries (`get_active_stories_queryset`, `get_accessible_story_or_404`, `get_user_active_stories`) filter by `expires_at__gt=timezone.now()` and `is_deleted=False`.

## 2. Idempotent Media Cleanup
- `apps.stories.services.cleanup_expired_stories(grace_hours=24)` (exposed via `python manage.py cleanup_expired_stories`) finds stories past `expires_at + grace_hours` that are **not** referenced by `StoryHighlightItem`.
- It safely deletes their managed local media files via `get_media_storage()` and marks `is_deleted=True`, leaving highlighted stories intact.
- **Recommended Production Schedule (Celery Beat / Cron):**
  - Run `manage.py cleanup_expired_stories --grace-hours=24` hourly via OS cron or Celery Beat (`@periodic_task`) once Redis/Celery is provisioned.

## 3. Privacy & Security
- Viewers list (`GET /api/v1/stories/{id}/viewers/`) is strictly restricted to the story owner.
- Private stories and private user profiles (`profiles_user_profile.is_private=True`) return `403 Forbidden` to non-owners.
- Media binaries are never stored in MySQL; images and videos are validated by content/magic bytes via `apps.core.storage`.
