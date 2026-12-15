# Vibe Circle: Docker & Deployment Validation Report

**Date:** 2026-12-15  

---

## 1. Issues Discovered & Fixed

| File | Issue Discovered | Fix Applied |
| :--- | :--- | :--- |
| `backend/requirements.txt` | Encoded as UTF-16 LE with BOM (`\xff\xfe`), which can break `pip install` in Linux containers. | Converted to **UTF-8 without BOM** with `\n` line endings (`b'asgi'` verified). |
| `docker-compose.yml` | Used hardcoded fallback DB passwords (`change_me_db_password`, `change_me_root_password`) and did not mount `static_data`/`media_data` into `frontend`. | Required explicit `${DB_PASSWORD:?...}` and `${DB_ROOT_PASSWORD:?...}`; mounted `media_data:/app/media:ro` and `static_data:/app/static:ro` into `frontend`. |
| `frontend/nginx.conf` | Proxied `/static/` and `/media/` to Gunicorn (which does not serve media when `DEBUG=False`) and lacked security headers/CSP. | Configured Nginx `alias /app/static/` and `alias /app/media/` with cache headers, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy`. |
| `backend/api/views.py` | `/api/health/` returned `401 Unauthorized` due to default `IsAuthenticated` permission. | Added `@authentication_classes([])` and `@permission_classes([AllowAny])`. |

---

## 2. Configuration Verified by Inspection

- **Non-root backend execution:** `backend/Dockerfile` creates `appuser` / `appgroup` and switches with `USER appuser`.
- **Dockerignore:** `backend/.dockerignore` excludes `.env`, `venv/`, `media/`, `static/`, `logs/`, `db.sqlite3`.
- **Health checks:**
  - `db`: `healthcheck.sh --connect --innodb_initialized`
  - `backend`: `http://127.0.0.1:8000/api/v1/health/` (and `/api/health/` now also unauthenticated)
  - `frontend`: `wget -qO- http://127.0.0.1:80/`
- **SPA routing & API proxy:** `frontend/nginx.conf` routes `/api/` -> `http://backend:8000` and falls back to `/index.html` for client-side routes.

---

## 3. Tests Executed & Honest Validation Status

- **Executed:**
  - Verified `backend/requirements.txt` encoding is UTF-8 without BOM.
  - Verified `/api/health/` returns `200 OK` without authentication (`api.tests.HealthCheckTests`).
  - Verified `npm run build` (`vite build` + `tsc -b`) produces `frontend/dist/`.
- **Not Executed (Blocker):**
  - `docker` / `docker compose` is **not installed** in this Windows environment (`Get-Command docker` failed).
  - Therefore, `docker compose config`, `docker compose build`, `docker compose up -d`, and live container runtime health checks **must be executed on a Docker-enabled host/CI runner** before declaring container deployment verified.
