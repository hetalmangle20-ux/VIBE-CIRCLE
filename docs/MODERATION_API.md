# Moderation & Security API (`/api/v1/moderation/`)

All endpoints require `Authorization: Bearer <access_token>` and return `{ success, message, data/errors }`.

## User-Facing Endpoints
| Endpoint | Method | Permission | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/moderation/reports/` | `POST` | `IsAuthenticated` (`20/hour` throttle) | Submit a report (`target_type`, `target_id`, `reason`, `description`). Deduplicates pending/reviewing reports from the same reporter. |
| `/api/v1/moderation/reports/my/` | `GET` | `IsAuthenticated` | Paginated list of own submitted reports (excludes `moderator_notes`). |
| `/api/v1/moderation/reports/my/{id}/` | `GET` | `IsAuthenticated` (reporter only) | View own submitted report status & resolution details. |
| `/api/v1/moderation/status/me/` | `GET` | `IsAuthenticated` | Safe account restriction status (`status`, `restricted_until`, `can_post`, `can_comment`, `can_message`). |

## Moderator & SuperAdmin Endpoints
| Endpoint | Method | Permission | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/moderation/stats/` | `GET` | `IsModeratorOrSuperAdmin` | Aggregated report counts (`total_reports`, `pending`, `reviewing`, `action_taken`, `dismissed`, `escalated`, `active_restrictions`) and recent actions. |
| `/api/v1/moderation/queue/` | `GET` | `IsModeratorOrSuperAdmin` | Paginated report queue (`?status=`, `?reason=`, `?target_type=`, `?assigned_moderator=`). |
| `/api/v1/moderation/reports/{id}/` | `GET`, `PATCH` | `IsModeratorOrSuperAdmin` | Inspect report or update `status`, `moderator_notes`, `resolution_details`. |
| `/api/v1/moderation/reports/{id}/assign/` | `POST` | `IsModeratorOrSuperAdmin` | Assign report to self or another active moderator. |
| `/api/v1/moderation/reports/{id}/resolve/` | `POST` | `IsModeratorOrSuperAdmin` | Mark report `action_taken`. |
| `/api/v1/moderation/reports/{id}/dismiss/` | `POST` | `IsModeratorOrSuperAdmin` | Mark report `dismissed`. |
| `/api/v1/moderation/reports/{id}/escalate/` | `POST` | `IsModeratorOrSuperAdmin` | Mark report `escalated`. |
| `/api/v1/moderation/actions/` | `GET`, `POST` | `IsModeratorOrSuperAdmin` | List immutable audit log or issue moderation action (`warning`, `content_hidden`, `content_removed`, `content_restored`, `user_restricted`, `user_suspended`, `user_banned`, `community_restricted`, `account_reinstated`). |
| `/api/v1/moderation/users/{id}/history/` | `GET` | `IsModeratorOrSuperAdmin` | View immutable moderation history for a user. |
| `/api/v1/moderation/moderators/` | `GET` | `IsSuperAdmin` | Paginated list of current moderators and superadmins (`?q=`). |
| `/api/v1/moderation/users/{id}/role/` | `POST` | `IsSuperAdmin` | Grant or revoke moderator (`is_staff`) privileges. |
