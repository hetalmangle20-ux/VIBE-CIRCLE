# Notifications API (`/api/v1/notifications/`)

All endpoints require `Authorization: Bearer <access_token>` and return `{ success, message, data/errors }`. Notifications cannot be created directly via API—they are dispatched internally by backend services.

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/v1/notifications/` | `GET` | Paginated notifications for the authenticated user (`?filter=all\|unread\|likes\|comments\|follows`, `?notification_type=`, `?is_read=`). Excludes blocked actors. |
| `/api/v1/notifications/unread-count/` | `GET` | Unread notification count (`unread_count`). |
| `/api/v1/notifications/{id}/read/` | `POST` | Mark a single notification as read (recipient only). |
| `/api/v1/notifications/read-all/` | `POST` | Mark all unread notifications as read. |
| `/api/v1/notifications/{id}/` | `DELETE` | Delete a notification (recipient only). |
| `/api/v1/notifications/preferences/` | `GET`, `PATCH` | Retrieve or update user notification preferences (`likes`, `comments`, `mentions`, `follows`, `messages`, `communities`, `email_digest`). |
