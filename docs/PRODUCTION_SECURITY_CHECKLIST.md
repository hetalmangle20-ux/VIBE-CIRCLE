# Vibe Circle: Production Security Checklist

**Date:** 2026-12-15  

---

## 1. Environment & Secret Security

- [x] `backend/.env` and `frontend/.env` are git-ignored (`.gitignore`) and excluded from `backend/.dockerignore`.
- [x] Verified Git history (`git log --all --stat -- "*env*"`) contains only `.env.example` and `frontend/.env.production` (no `.env` secrets committed).
- [x] Removed hardcoded default passwords from `docker-compose.yml`.
- [ ] **Action Required (Credential Rotation):** Rotate the local Gmail App Password (`EMAIL_HOST_PASSWORD`) in `backend/.env` and generate a fresh 50+ character `DJANGO_SECRET_KEY`, `DB_PASSWORD`, and `DB_ROOT_PASSWORD` before production deployment. *(Never reuse dev credentials in production.)*

---

## 2. Django & Nginx Security Controls

- [x] `DEBUG=False` in production enforces `SECURE_SSL_REDIRECT`, `SECURE_HSTS_SECONDS=31536000`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE`, `SESSION_COOKIE_HTTPONLY`, `SECURE_CONTENT_TYPE_NOSNIFF`, `X_FRAME_OPTIONS='DENY'`.
- [x] JWT authentication (`SimpleJWT` + `EnforcedJWTAuthentication`) with token rotation and blacklisting on logout, plus suspension/ban enforcement.
- [x] Scoped rate limiting on login, register, password reset, OTP request/verify, and moderation reports.
- [x] File upload validation (extension, MIME, size limits) in `apps/core/storage.py`.
- [x] Nginx security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`) configured in `frontend/nginx.conf`.

---

## 3. E2EE & Messaging Security

- [x] Fail-closed direct message encryption in `MessagesPage.tsx`.
- [x] `ECDH P-256` + `HKDF-SHA-256` (directional conversation keys) + `AES-GCM 256` with `AAD` (`v2:`).
- [x] Per-conversation `encryption_iv` uniqueness and 12-byte IV / >= 16-byte ciphertext validation on both send and edit.
- [x] Public-key JWK validation (rejecting private parameter `d`) and `confirm_key_reset=true` guard against silent key replacement.
- [x] Redacted encrypted previews in conversations and notifications; excluded encrypted messages from server-side search.

---

## 4. Remaining Production Blockers

1. Run `docker compose config && docker compose build && docker compose up -d` on a Docker host and verify `collectstatic` + `migrate` + Nginx `/static/` and `/media/` serving.
2. Rotate all development secrets (`DJANGO_SECRET_KEY`, `EMAIL_HOST_PASSWORD`, DB passwords) before going live.
3. Configure production TLS termination (e.g., reverse proxy / load balancer with HTTPS) in front of Nginx port 80.
