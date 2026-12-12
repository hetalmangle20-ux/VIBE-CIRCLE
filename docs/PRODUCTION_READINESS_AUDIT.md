# Production Readiness Audit

## 1. Audit Summary
- **Backend (`backend/`):** Django 6.1.4 + DRF 3.18.3 + PyMySQL 1.2.4 + SimpleJWT 5.5.1 + `EnforcedJWTAuthentication`.
- **Frontend (`frontend/`):** React 19 + TypeScript 7 + Vite 8 + Tailwind CSS v4.
- **Database:** MySQL / MariaDB (`10.11.19-MariaDB` verified locally).

## 2. Production Blockers Identified (Pre-Phase 13)
1. **Email Backend (`mail.E001`):** `MAILERS['default']['BACKEND']` defaulted to `console.EmailBackend` even when `DJANGO_DEBUG=False`, failing `manage.py check --deploy` and preventing real SMTP delivery.
2. **HTTPS & Cookie Security (`security.W004`, `W008`, `W012`, `W016`):** Missing `SECURE_SSL_REDIRECT`, `SECURE_HSTS_SECONDS`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `CSRF_TRUSTED_ORIGINS`, and `SECURE_PROXY_SSL_HEADER`.
3. **Production WSGI/ASGI Server:** `gunicorn` was not listed in `backend/requirements.txt`, and no `whitenoise` / reverse-proxy static serving configuration existed.
4. **Database Resilience:** `CONN_HEALTH_CHECKS` was not enabled in `DATABASES['default']`, and request upload size caps (`DATA_UPLOAD_MAX_MEMORY_SIZE`) were not explicitly configured.
5. **Containerization & SPA Routing:** No `Dockerfile`, `.dockerignore`, `docker-compose.yml`, or Nginx SPA `try_files` fallback config existed.
6. **Frontend Production API URL:** Uses `VITE_API_BASE_URL` (defaults to `/api/v1` for same-origin reverse proxy); requires explicit Nginx/CDN routing in production.
7. **Background Jobs & Real-Time:** Expired story cleanup (`cleanup_expired_stories`) and media cleanup are manual management commands; Django Channels + Redis WebSockets are not enabled yet (REST polling is active).

## 3. Recommended Cost-Conscious Architecture
- **Frontend:** Static Vite build (`frontend/dist/`) served by Nginx (or Cloudflare Pages / Vercel) with SPA fallback and `/api/` + `/media/` reverse proxy.
- **Backend API:** Single-node or horizontally scaled Gunicorn (`config.wsgi:application`) behind Nginx with HTTPS termination.
- **Database:** Managed MySQL 8.0+ / MariaDB 10.11+ with `utf8mb4`, `CONN_MAX_AGE=60`, `CONN_HEALTH_CHECKS=True`, and automated daily `mysqldump` backups.
- **Media Storage:** Local persistent volume behind Nginx for initial single-node launch, migrating to S3 / Cloudflare R2 via `MEDIA_STORAGE_BACKEND=s3` when scaling beyond one host.
- **Background Tasks:** Cron / systemd timer / platform scheduled job running `python manage.py cleanup_expired_stories` daily; defer Celery + Redis until async video transcoding or WebSocket messaging is required.
