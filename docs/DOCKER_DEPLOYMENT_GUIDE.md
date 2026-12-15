# Vibe Circle: Docker Deployment Guide

**Date:** 2026-12-16  

---

## 1. Architecture

- **`db` (`mariadb:10.11`):** Persists data in `mariadb_data`; health-checked via `healthcheck.sh --connect --innodb_initialized`.
- **`migrate` (one-shot init service):** Waits for `db` healthy, runs `python manage.py migrate --noinput && python manage.py collectstatic --noinput` once (prevents simultaneous multi-replica migration races), and populates `static_data`.
- **`backend` (Gunicorn, non-root `appuser`):** Starts only after `migrate` completes (`service_completed_successfully`); shares `DB_NAME`, `DB_USER`, `DB_PASSWORD` with `db`.
- **`frontend` (`nginx:1.27-alpine`):** Serves SPA (`dist/`), mounts `static_data` and `media_data` read-only at `/app/static` and `/app/media`, proxies `/api/` to `backend:8000`, and sets CSP + security headers.

---

## 2. Required Environment Variables

Set these in the shell or CI environment (no default passwords):
- `DB_NAME` (default `vibe_circle`)
- `DB_USER` (default `vibe_user`)
- `DB_PASSWORD` (**required**)
- `DB_ROOT_PASSWORD` (**required**)
- Plus `backend/.env` with `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, and `EMAIL_*`.

---

## 3. Verification Commands (Run on a Docker-Enabled Host)

> **Note:** `docker` was not installed on the local Windows workstation, so these commands **require manual execution** on your staging/deployment host:

```bash
docker compose config
docker compose build
docker compose up -d
docker compose ps
curl -f http://localhost/api/health/
curl -f http://localhost/api/v1/health/
```
