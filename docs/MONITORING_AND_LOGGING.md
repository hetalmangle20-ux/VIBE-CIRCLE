# Monitoring and Logging Strategy

## 1. Structured Console Logging (`backend/config/settings.py`)
- `django` and `vibe_circle` loggers emit timestamped structured lines (`[{asctime}] {levelname} {name}: {message}`) to `stdout`/`stderr` for Docker/systemd log rotation.
- Never log passwords, JWT tokens, `DJANGO_SECRET_KEY`, or email verification/reset tokens.
- Covered events: API exceptions (`custom_exception_handler`), authentication failures (`401`/`403`), moderation actions (`Moderation action=...`), and account deactivation/reactivation.

## 2. Health & Readiness Checks
- Endpoint: `GET /api/v1/health/` (`AllowAny`, no auth required).
- Verifies MySQL/MariaDB connectivity via `connection.ensure_connection()`. Returns `200 OK` when healthy or `503 Service Unavailable` when degraded.
- Container `HEALTHCHECK` probes `/api/v1/health/` every `30s` (`backend/Dockerfile`).

## 3. Log Rotation & External Monitoring
- Under Docker: configure `json-file` driver with `max-size: "10m"` and `max-file: "5"`.
- Under systemd/bare-metal: route Gunicorn logs via `journald` or `logrotate`.
- Optional future integration: Sentry SDK (`SENTRY_DSN`) can be added without modifying application views.
