# Platform Security Audit (Phase 11)

## 1. Controls Verified & Enforced
- **Authentication & JWT:** `EnforcedJWTAuthentication` + SimpleJWT rotation + `token_blacklist` (`ACCESS=30m`, `REFRESH=7d`). Suspended/banned users are blocked even with valid unexpired access tokens.
- **Password Security:** Django `AUTH_PASSWORD_VALIDATORS` + PBKDF2 hashing; never logged or exposed in serializers.
- **Object-Level Permissions & IDOR:** All profile, message, post, reel, story, community, notification, recent search, and report endpoints derive the acting user from `request.user` and enforce ownership/membership.
- **File Upload Validation:** Content/magic-byte validation (`Pillow` for images, `ftyp`/EBML for video, `%PDF-` for PDFs) + size caps in `apps/core/storage.py`.
- **Rate Limiting:** Global `anon` (`60/minute`), `user` (`240/minute`), plus scoped throttles on `auth_login` (`20/minute`), `auth_register` (`10/minute`), `auth_password_reset` (`10/minute`), and `moderation_report` (`20/hour`).
- **Error Handling & Secrets:** Centralized `custom_exception_handler` masks internal exceptions; `.env` is gitignored; `DEBUG=False` requires `DJANGO_SECRET_KEY`.

## 2. Documented Limitations / Recommendations
- **Local Media Serving:** In `DEBUG=True`, `/media/` is served directly by Django; in production, serve media behind S3/Cloudflare R2 + signed URLs for private content.
- **In-Memory Throttling:** Default DRF `LocMemCache` throttling is per-process; configure `CACHES` with Redis in multi-worker production deployments.
