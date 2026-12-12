# Reels Video & Feed Architecture

## 1. Media Upload & Validation
- **Video Formats:** `.mp4`, `.mov`, `.webm` (max **100 MB**), validated via container magic bytes (`ftyp` / EBML) in `apps.core.storage.validate_video_file`.
- **Thumbnails:** `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif` (max **10 MB**), validated via Pillow `Image.verify()`.
- **Storage:** Stored via `apps.core.storage.get_media_storage()` under `reels/videos/` and `reels/thumbnails/`. MySQL stores only URLs and metadata—never video binaries.

## 2. Video Processing & Future Transcoding
- Direct validated uploads are marked `processing_status = 'ready'` immediately so local development works without external media workers.
- **Future Production Pipeline (FFmpeg + Celery/Redis):**
  - On upload, set `processing_status = 'processing'`.
  - Dispatch background worker using `ffmpeg` / `ffprobe` to extract exact `duration` & dimensions, generate a poster `thumbnail` if omitted, and transcode adaptive HLS/MP4 bitrates.
  - Upload processed assets to S3/Cloudflare R2 + CDN and update `processing_status = 'ready'` (or `'failed'` on error).

## 3. Feed Performance & Privacy
- **Cursor Pagination:** `ReelFeedCursorPagination` orders by `(-published_at, -id)` to prevent duplicate or skipped items under concurrent inserts.
- **Zero N+1 Queries:** `select_related('user', 'user__profile')`, `prefetch_related('hashtags')`, and `Exists(...)` subqueries for `is_liked` / `is_bookmarked`.
- **Privacy Enforcement:** Excludes `is_deleted=True`, `processing_status != 'ready'`, `user.is_active=False`, non-public reels, and reels from private profiles (`profiles_user_profile.is_private=True`) for non-owners.
