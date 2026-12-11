# Media Storage Architecture

## Overview
Media binaries (images, videos, audio, documents) are **never** stored in MySQL. MySQL stores only file references (`file_url`), metadata (`mime_type`, `file_size`, `duration_seconds`, `aspect_ratio`), and ownership relationships.

## Storage Abstraction (`backend/apps/core/storage.py`)
- `get_media_storage()` selects the storage backend based on `MEDIA_STORAGE_BACKEND` (`.env`):
  - `local` (default): Uses Django `FileSystemStorage` rooted at `MEDIA_ROOT` (`backend/media/`) and served at `MEDIA_URL` (`/media/`) in `DEBUG` mode.
  - Future cloud backends (`s3`, `cloudinary`): Will plug into `default_storage` / `django-storages` without changing callers.
- `build_media_upload_path(category, filename)` generates collision-free UUID-based paths.

## Content-Based Validation
Uploads are validated on actual file content, not just file extensions:
- **Images** (`validate_image_file`): Max 10 MB; `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`; verified via `Pillow` (`Image.verify()`).
- **Videos** (`validate_video_file`): Max 100 MB; `.mp4`, `.mov`, `.webm`; verified via container magic bytes (`ftyp` for MP4/MOV, EBML header for WebM).
- **Documents** (`validate_document_file`): Max 25 MB; `.pdf`, `.txt`; PDF verified via `%PDF-` header.
