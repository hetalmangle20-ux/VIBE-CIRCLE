# Development Setup

## Prerequisites
- Python 3.12+ (tested on Python 3.14.6)
- MySQL 8.0+
- Node.js 20+ (for `frontend/`)

## Backend Setup

1. Create and activate the virtual environment:
   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\activate
   ```
2. Install dependencies:
   ```powershell
   python -m pip install -r requirements.txt
   ```
3. Configure environment variables:
   Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials (`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`) and `DJANGO_SECRET_KEY`.
4. Create the MySQL database:
   ```sql
   CREATE DATABASE vibe_circle CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
5. Run system checks and migrations:
   ```powershell
   python manage.py check
   python manage.py migrate
   ```
6. Start the development server:
   ```powershell
   python manage.py runserver
   ```
   - Health check: `http://127.0.0.1:8000/api/v1/health/`
   - Swagger UI: `http://127.0.0.1:8000/api/docs/`
   - ReDoc: `http://127.0.0.1:8000/api/redoc/`

## Frontend Setup
```powershell
cd frontend
npm install
npm run dev
npm test
```
Vite proxies `/api/*` requests to `http://127.0.0.1:8000`. Optional `VITE_API_BASE_URL` overrides the `/api/v1` base path. Messaging and unread notification badges poll REST endpoints (`10s` and `30s` intervals) because WebSocket/Redis channels are not yet enabled in development.

For staging and production deployments (Gunicorn, Nginx, Docker Compose, TLS, MySQL backups, and SMTP), see `docs/PRODUCTION_DEPLOYMENT.md`.

## Phase 1 Environment Variables
- `JWT_ACCESS_MINUTES` (default `30`)
- `JWT_REFRESH_DAYS` (default `7`)
- `EMAIL_BACKEND` (default `django.core.mail.backends.console.EmailBackend`, configured via `MAILERS` in Django 6.1)
- `DEFAULT_FROM_EMAIL` (default `noreply@vibecircle.app`)
- `FRONTEND_URL` (default `http://localhost:5173`)

## Phase 3 — Redis & Django Channels (Future Real-Time Setup)
Redis is not required for Phase 3 REST endpoints. To enable WebSocket real-time messaging in the future:
1. Install and start Redis 7+ (e.g. Docker: `docker run -d -p 6379:6379 redis:7-alpine`).
2. Install `channels` and `channels-redis` in `backend/venv`.
3. Set `REDIS_URL=redis://127.0.0.1:6379/0` in `backend/.env`.
4. Configure `CHANNEL_LAYERS` and `ProtocolTypeRouter` in `backend/config/asgi.py` (see `docs/MESSAGING_ARCHITECTURE.md`).

## Phase 4 — Video Storage & Processing Notes
- Video uploads accept `.mp4`, `.mov`, `.webm` up to `100 MB`; thumbnails accept `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif` up to `10 MB`.
- Local storage writes to `backend/media/reels/`. For production CDN delivery and FFmpeg transcoding/auto-thumbnails, see `docs/REELS_ARCHITECTURE.md`.

## Phase 5 — Posts Media Notes
- Post media uploads store images under `backend/media/posts/images/` and videos under `backend/media/posts/videos/`.
- Multi-image posts support up to 10 media items per request with preserved `position` ordering.

## Phase 6 — Story Expiry Cleanup
Run expired story & media cleanup manually or via cron/Celery Beat:
```powershell
python manage.py cleanup_expired_stories --grace-hours=24
```
Stories pinned in `StoryHighlight` are preserved during cleanup.

## Phase 7 — Social Counter Reconciliation
To verify and repair `UserProfile.followers_count` and `following_count` from `social_follow`:
```powershell
python manage.py reconcile_social_counts
```

## Phase 8 — Communities Media Notes
- Community avatar and cover uploads are stored under `backend/media/communities/avatars/` and `backend/media/communities/covers/`.

## Phase 9 — Notifications Notes
- Notifications are generated server-side via `apps.notifications.services.notify_safe` and respect user preferences and bidirectional blocks.
- Real-time WebSocket push shares the Redis + Channels setup documented in `docs/MESSAGING_ARCHITECTURE.md`.

## Phase 10 — Search & Discovery Notes
- Search queries are limited to 100 characters and run via Django ORM against MySQL/MariaDB without external search services.
- Recent searches are stored per-user in `search_recent_search` (capped at 20 entries per user).

## Phase 11 — Moderation & Rate Limit Environment Variables
- `THROTTLE_ANON` (default `60/minute`), `THROTTLE_USER` (default `240/minute`)
- `THROTTLE_AUTH_LOGIN` (default `20/minute`), `THROTTLE_AUTH_REGISTER` (default `10/minute`)
- `THROTTLE_AUTH_RESET` (default `10/minute`), `THROTTLE_MODERATION_REPORT` (default `20/hour`)
