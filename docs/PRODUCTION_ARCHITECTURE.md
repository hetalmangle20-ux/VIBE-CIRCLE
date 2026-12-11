# Production Architecture

## 1. Service Topology
1. **Reverse Proxy / Frontend (`frontend/Dockerfile`, `frontend/nginx.conf`):**
   - Serves the compiled React + Vite SPA (`frontend/dist/`) via Nginx with `try_files $uri $uri/ /index.html;`.
   - Terminates TLS (in production load balancer / Nginx HTTPS server block) and proxies `/api/`, `/static/`, and `/media/` to Gunicorn (`backend:8000`).
2. **Backend API (`backend/Dockerfile`):**
   - Django 6.1.4 + DRF served by Gunicorn (`config.wsgi:application`, 3 workers, 60s timeout) as non-root `appuser`.
   - Future real-time WebSockets use `config.asgi:application` with Daphne/Uvicorn + Redis (`CHANNEL_LAYERS`).
3. **Database (`MariaDB 10.11` / `MySQL 8.0+`):**
   - Primary relational store (`utf8mb4`, `STRICT_TRANS_TABLES`, `CONN_MAX_AGE=60`, `CONN_HEALTH_CHECKS=True`).
4. **Media & Static Storage:**
   - Static files collected to `backend/static/` via `collectstatic`.
   - Media files stored outside MySQL in persistent volume (`/app/media` -> S3/Cloudflare R2 via `MEDIA_STORAGE_BACKEND=s3`).
5. **Email Delivery:**
   - SMTP backend (`EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`) when `DJANGO_DEBUG=False`.
6. **Scheduled Maintenance:**
   - Daily cron / systemd timer running `python manage.py cleanup_expired_stories`.
   - Redis + Celery deferred until async video transcoding or WebSocket messaging is activated.

## 2. Network & Scaling Strategy
- **Initial Launch (Single Node / Managed DB):** 1x App VM (Nginx + Gunicorn) + 1x Managed MySQL/MariaDB (~USD \$15–\$35/mo).
- **Horizontal Scale:** Move media to S3/R2 + CDN, add Redis for shared DRF throttling & Channels, and scale Gunicorn containers behind a load balancer.
