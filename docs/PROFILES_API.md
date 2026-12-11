# Profiles API (`/api/v1/profiles/`)

All endpoints use the standard Vibe Circle response envelope (`{ success, message, data/errors }`).

| Endpoint | Method | Auth | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/profiles/me/` | `GET` | Bearer JWT | Retrieve full own profile, including `email`, `is_email_verified`, `is_private`, `show_activity_status`, `joined_at`, and `completeness`. |
| `/api/v1/profiles/me/` | `PATCH` | Bearer JWT | Update own profile fields (`display_name`, `username`, `bio`, `website`, `location`, `role_title`, `is_private`, `show_activity_status`). |
| `/api/v1/profiles/{username}/` | `GET` | Public / JWT | Retrieve an active user's profile by username. Returns `404` if unknown or inactive, full profile if owner, limited preview if `is_private=True`, or full public profile otherwise. |
| `/api/v1/profiles/me/avatar/` | `POST` | Bearer JWT | Upload/replace avatar (`multipart/form-data`, field `avatar`, max 10 MB, jpg/jpeg/png/webp/gif, verified via Pillow). |
| `/api/v1/profiles/me/avatar/` | `DELETE` | Bearer JWT | Remove avatar and delete managed local media file. |
| `/api/v1/profiles/me/cover/` | `POST` | Bearer JWT | Upload/replace cover image (`multipart/form-data`, field `cover`, max 10 MB, jpg/jpeg/png/webp/gif, verified via Pillow). |
| `/api/v1/profiles/me/cover/` | `DELETE` | Bearer JWT | Remove cover image and delete managed local media file. |
