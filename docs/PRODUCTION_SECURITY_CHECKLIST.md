# Vibe Circle: Production Security Checklist (Phase 14.3)

**Date:** 2026-12-16  

---

- [x] **Secrets & Git:** `.env` files excluded from `.gitignore` and `backend/.dockerignore`; verified `git log --all --stat -- "*env*"` has no committed `.env` secrets.
- [x] **Docker Credentials:** Removed hardcoded fallback DB passwords in `docker-compose.yml`; `db`, `migrate`, and `backend` share identical `DB_NAME`/`DB_USER`/`DB_PASSWORD`.
- [x] **Migrations:** Controlled one-shot `migrate` service runs `migrate --noinput && collectstatic --noinput` before `backend` starts.
- [x] **Requirements:** `backend/requirements.txt` converted to UTF-8 without BOM.
- [x] **Health Checks:** Both `/api/health/` and `/api/v1/health/` work unauthenticated without leaking secrets.
- [x] **E2EE Fail-Closed:** Direct messages block sending when Web Crypto/IndexedDB is missing, keys are initializing/locked, or recipient public key is unavailable; `HKDF-SHA-256` + `AAD` (`v2:`) verified with real production function tests.
- [x] **Attachment & Group Honesty:** UI explicitly warns that attachments are not E2EE and group chats are not E2EE.
- [x] **Nginx & CSP:** Static/media served from Nginx read-only volumes; security headers and `Content-Security-Policy` configured.
- [ ] **Manual Checks Required:** Run `docker compose config && docker compose build && docker compose up -d` on a Docker host; rotate dev `DJANGO_SECRET_KEY`, `EMAIL_HOST_PASSWORD`, and DB passwords before production launch.
