# Posts Architecture

## 1. Media Handling & Ordering
- Reuses `apps.core.storage.get_media_storage()` and content-based validators (`validate_image_file`, `validate_video_file`).
- Images are inspected via Pillow to record `width` and `height` alongside `file_size` and `position`.
- `PostMedia` preserves explicit ordering (`position`) and supports reordering via `PATCH /api/v1/posts/{id}/` (`media_order`).
- Media binaries are never stored in MySQL; local storage writes to `backend/media/posts/` and can be switched to S3/CDN via `MEDIA_STORAGE_BACKEND`.

## 2. Feed Performance & Privacy
- **Cursor Pagination:** `PostFeedCursorPagination` orders by `(-published_at, -id)` for stable infinite scrolling.
- **Zero N+1 Queries:** `select_related('user', 'user__profile')`, `prefetch_related('media', 'hashtags', 'mentions__mentioned_user')`, and `Exists(...)` annotations for `is_liked` and `is_bookmarked`.
- **Visibility & Privacy:** Excludes `is_deleted=True`, `user.is_active=False`, non-public posts, and posts from private profiles (`profiles_user_profile.is_private=True`) for non-owners.
- **Profile Counter Sync:** `create_post` and `delete_post` atomically update `UserProfile.posts_count` using `F()` expressions inside `@transaction.atomic`.
