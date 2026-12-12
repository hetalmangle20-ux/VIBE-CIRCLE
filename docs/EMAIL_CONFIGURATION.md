# Production Email Configuration

## 1. Environment Variables (`backend/config/settings.py`)
When `DJANGO_DEBUG=False`, Django `MAILERS` defaults to `django.core.mail.backends.smtp.EmailBackend`.
Required production env vars:
- `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend`
- `DEFAULT_FROM_EMAIL=noreply@vibecircle.app`
- `EMAIL_HOST`, `EMAIL_PORT=587`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `EMAIL_USE_TLS=True`, `EMAIL_TIMEOUT=10`

## 2. Supported Flows & Rate Limits
- Registration verification, resend verification, password reset (`THROTTLE_AUTH_RESET=10/minute`), and moderation notifications (`_notify_moderation_outcome`).
- Tokens are never logged in `vibe_circle` logs.

## 3. Safe Verification Procedure
```bash
DJANGO_DEBUG=False python manage.py shell -c "from django.core.mail import send_mail; send_mail('Vibe Circle SMTP Test', 'OK', 'noreply@vibecircle.app', ['ops@example.com'])"
```
*(No live SMTP credentials are configured in this workspace; verify against your SMTP provider before go-live.)*
