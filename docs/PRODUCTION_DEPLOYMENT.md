# Production Deployment Guide

## 1. Environment Separation
- **Local Development:** `DJANGO_DEBUG=True`, `EMAIL_BACKEND=console`, Vite dev server (`npm run dev`).
- **Staging:** `DJANGO_DEBUG=False`, dedicated staging MySQL database, staging domain in `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`.
- **Production:** `DJANGO_DEBUG=False`, 50+ char `DJANGO_SECRET_KEY`, HTTPS TLS termination, `DJANGO_SECURE_SSL_REDIRECT=True`, `DJANGO_SECURE_HSTS_SECONDS=31536000`, SMTP email configured.

## 2. Secret Generation
```bash
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

## 3. Deployment Steps (Docker Compose / Linux Host)
1. Copy `backend/.env.example` to `backend/.env` and set production secrets, DB credentials, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, and SMTP settings.
2. Build and start containers:
   ```bash
   docker compose build
   docker compose up -d db
   docker compose run --rm backend python manage.py migrate --noinput
   docker compose run --rm backend python manage.py collectstatic --noinput
   docker compose run --rm backend python manage.py check --deploy
   docker compose up -d
   ```
3. Verify health:
   ```bash
   curl -fsS http://127.0.0.1:8000/api/v1/health/
   ```
4. Schedule daily expired-story cleanup:
   ```cron
   0 3 * * * docker compose exec -T backend python manage.py cleanup_expired_stories
   ```
