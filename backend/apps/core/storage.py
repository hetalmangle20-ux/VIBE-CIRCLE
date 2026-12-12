import os
import uuid
from io import BytesIO
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.storage import FileSystemStorage, default_storage
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
ALLOWED_VIDEO_EXTENSIONS = {'.mp4', '.mov', '.webm'}
ALLOWED_AUDIO_EXTENSIONS = {'.mp3', '.wav', '.ogg', '.m4a'}
ALLOWED_DOCUMENT_EXTENSIONS = {'.pdf', '.txt'}

MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024      # 10 MB
MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024     # 100 MB
MAX_AUDIO_SIZE_BYTES = 20 * 1024 * 1024      # 20 MB
MAX_DOCUMENT_SIZE_BYTES = 25 * 1024 * 1024   # 25 MB


def get_media_storage():
    """
    Return the configured media storage backend.

    Currently uses Django's local FileSystemStorage in development and can be
    switched to S3/Cloudinary via MEDIA_STORAGE_BACKEND without changing callers.
    """
    backend = getattr(settings, 'MEDIA_STORAGE_BACKEND', 'local').lower()
    if backend == 'local':
        return FileSystemStorage(location=settings.MEDIA_ROOT, base_url=settings.MEDIA_URL)
    return default_storage


def build_media_upload_path(category: str, filename: str) -> str:
    """Generate a collision-free storage path preserving the sanitized extension."""
    ext = os.path.splitext(filename)[1].lower()
    return f'{category}/{uuid.uuid4().hex}{ext}'


def validate_image_file(uploaded_file) -> None:
    """Validate an uploaded image by size, extension, and actual image header."""
    if uploaded_file.size > MAX_IMAGE_SIZE_BYTES:
        raise ValidationError('Image file exceeds the 10 MB size limit.')

    ext = os.path.splitext(uploaded_file.name)[1].lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError('Unsupported image format. Allowed: jpg, jpeg, png, webp, gif.')

    pos = uploaded_file.tell()
    try:
        raw = uploaded_file.read()
        with Image.open(BytesIO(raw)) as img:
            img.verify()
    except (UnidentifiedImageError, OSError) as exc:
        raise ValidationError('Uploaded file is not a valid image.') from exc
    finally:
        uploaded_file.seek(pos)


def validate_video_file(uploaded_file) -> None:
    """Validate an uploaded video by size, extension, and container magic bytes."""
    if uploaded_file.size > MAX_VIDEO_SIZE_BYTES:
        raise ValidationError('Video file exceeds the 100 MB size limit.')

    ext = os.path.splitext(uploaded_file.name)[1].lower()
    if ext not in ALLOWED_VIDEO_EXTENSIONS:
        raise ValidationError('Unsupported video format. Allowed: mp4, mov, webm.')

    pos = uploaded_file.tell()
    try:
        header = uploaded_file.read(16)
    finally:
        uploaded_file.seek(pos)

    is_mp4_or_mov = len(header) >= 8 and header[4:8] == b'ftyp'
    is_webm = header.startswith(b'\x1a\x45\xdf\xa3')
    if not (is_mp4_or_mov or is_webm):
        raise ValidationError('Uploaded file does not match a valid video signature.')


def validate_document_file(uploaded_file) -> None:
    """Validate an uploaded document by size, extension, and PDF header when applicable."""
    if uploaded_file.size > MAX_DOCUMENT_SIZE_BYTES:
        raise ValidationError('Document file exceeds the 25 MB size limit.')

    ext = os.path.splitext(uploaded_file.name)[1].lower()
    if ext not in ALLOWED_DOCUMENT_EXTENSIONS:
        raise ValidationError('Unsupported document format. Allowed: pdf, txt.')

    if ext == '.pdf':
        pos = uploaded_file.tell()
        try:
            header = uploaded_file.read(5)
        finally:
            uploaded_file.seek(pos)
        if header != b'%PDF-':
            raise ValidationError('Uploaded file is not a valid PDF document.')


def validate_audio_file(uploaded_file) -> None:
    """Validate an uploaded audio clip by size and extension."""
    if uploaded_file.size > MAX_AUDIO_SIZE_BYTES:
        raise ValidationError('Audio file exceeds the 20 MB size limit.')

    ext = os.path.splitext(uploaded_file.name)[1].lower()
    if ext not in ALLOWED_AUDIO_EXTENSIONS:
        raise ValidationError('Unsupported audio format. Allowed: mp3, wav, ogg, m4a.')
