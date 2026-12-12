# Accounts & Authentication API (`/api/v1/auth/`)

All endpoints return the standard Vibe Circle envelope:
- **Success:** `{ "success": true, "message": "...", "data": { ... } }`
- **Error:** `{ "success": false, "message": "...", "errors": { ... } }`

| Endpoint | Method | Auth | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/auth/register/` | `POST` | Public | Register user (`display_name`, `username`, `email`, `password`), send verification email, return user + JWT tokens. |
| `/api/v1/auth/login/` | `POST` | Public | Authenticate with `email` and `password`, return user + JWT access/refresh tokens. |
| `/api/v1/auth/logout/` | `POST` | Bearer JWT | Blacklist `refresh` token. |
| `/api/v1/auth/token/refresh/` | `POST` | Public | Rotate `refresh` token (old token is blacklisted) and return new `access` + `refresh`. |
| `/api/v1/auth/me/` | `GET`, `PATCH` | Bearer JWT | Get or update current user's basic profile (`display_name`, `username`, `bio`, `avatar_url`). |
| `/api/v1/auth/verify-email/` | `POST` | Public | Verify email with one-time `token`. |
| `/api/v1/auth/resend-verification/` | `POST` | Public / JWT | Re-issue email verification token (uses `request.user` if authenticated, or `email`). |
| `/api/v1/auth/forgot-password/` | `POST` | Public | Issue password reset email (always returns generic 200 to prevent email enumeration). |
| `/api/v1/auth/reset-password/` | `POST` | Public | Reset password with `token`, `new_password`, `confirm_password`. |
| `/api/v1/auth/change-password/` | `POST` | Bearer JWT | Change password using `current_password`, `new_password`, `confirm_password`. |
| `/api/v1/auth/deactivate/` | `POST` | Bearer JWT | Deactivate account (`is_active=False`) and optionally blacklist `refresh` token. |
| `/api/v1/auth/reactivate/` | `POST` | Public | Reactivate deactivated account with `email` + `password` and return JWT tokens. |
