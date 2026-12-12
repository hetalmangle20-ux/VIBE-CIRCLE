# Media and File Storage Production Guide

## 1. Current Media Handling
- All user uploads (`profiles`, `posts`, `reels`, `stories`, `messaging`, `communities`) are validated by magic bytes/content (`Pillow` for images, `ftyp`/EBML for video/audio, `%PDF-` for documents) and size caps in `backend/apps/core/storage.py`.
- Request limits enforced in `settings.py`: `DATA_UPLOAD_MAX_MEMORY_SIZE=105MB`, `FILE_UPLOAD_MAX_MEMORY_SIZE=10MB`.
- Files are never stored in MySQL; only storage paths/URLs are persisted.

## 2. Public vs Private Access & Cleanup
- **Local Single-Node:** Mount persistent volume at `/app/media` and serve via Nginx `/media/` with `X-Content-Type-Options: nosniff`.
- **Production Object Storage (S3 / Cloudflare R2):** Set `MEDIA_STORAGE_BACKEND=s3` (with `django-storages` + `boto3`), serve public avatars/posts via CDN, and issue short-lived signed URLs for private messages/stories.
- **Expired Story Cleanup:** Schedule `python manage.py cleanup_expired_stories` daily (safe, idempotent; preserves highlighted stories).
