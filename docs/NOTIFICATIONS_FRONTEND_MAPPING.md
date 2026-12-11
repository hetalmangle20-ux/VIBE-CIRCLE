# Notifications Frontend-to-Backend Mapping

## 1. Frontend Component Audit (`NotificationsPage.tsx`, `SettingsPage.tsx`, `Sidebar.tsx`, `Topbar.tsx`)

| UI Element / Interaction | File | Current State | Backend Endpoint | DB Tables & Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Notifications List** | `NotificationsPage.tsx` | Reads `MOCK_NOTIFICATIONS` | `GET /api/v1/notifications/?filter=` (paginated) | `notifications_notification`; `IsAuthenticated` (own only) |
| **Filter Pills (`all`, `unread`, `likes`, `comments`, `follows`)** | `NotificationsPage.tsx` | Client-side filter | `GET /api/v1/notifications/?filter=all\|unread\|likes\|comments\|follows` | `notifications_notification.category`, `is_read` |
| **Unread Count Badge** | `Sidebar.tsx`, `Topbar.tsx`, `NotificationsPage.tsx` | Hardcoded `3` / local count | `GET /api/v1/notifications/unread-count/` | `notifications_notification` (`is_read=False`) |
| **Mark Single Read** | `NotificationsPage.tsx` | Local `vc_read_notification_ids` | `POST /api/v1/notifications/{id}/read/` | `notifications_notification`; `IsNotificationRecipient` |
| **Mark All Read** | `NotificationsPage.tsx` | Local `setReadIds` | `POST /api/v1/notifications/read-all/` | `notifications_notification`; `IsAuthenticated` |
| **Notification Preferences** | `SettingsPage.tsx` (`Notifications` tab) | `localStorage` (`vc_user_settings`) | `GET / PATCH /api/v1/notifications/preferences/` | `notifications_notification_preference`; `IsAuthenticated` |
