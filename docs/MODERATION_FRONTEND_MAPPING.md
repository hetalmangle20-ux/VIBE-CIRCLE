# Moderation & Security Frontend-to-Backend Mapping

## 1. Frontend Audit & Integration Summary
- **Post Reporting (`PostCard.tsx`):** Integrated `ReportDialog` (`target_type="post"`).
- **Comment Reporting (`CommentItem.tsx`):** Integrated `ReportDialog` (`target_type="post_comment"`).
- **User Reporting (`ProfilePage.tsx`):** Integrated `ReportDialog` (`target_type="user"`).
- **Reel Reporting (`ReelsPage.tsx`):** Integrated `ReportDialog` (`target_type="reel"`).
- **Safety & My Reports (`SettingsPage.tsx` & `MyReportsPage.tsx`):** Integrated `AccountSafetyBanner` (`GET /api/v1/moderation/status/me/`) and `MyReportsSection` (`GET /api/v1/moderation/reports/my/`).
- **Admin Moderation Dashboard (`ModerationDashboardPage.tsx`):** Separate `/admin/moderation` route protected by `RoleGuard`, keeping Creator `DashboardPage.tsx` (`/dashboard`) intact.

## 2. UI-to-API Mapping

| UI Component / Page | Backend Endpoint | Models & Permissions |
| :--- | :--- | :--- |
| **`ReportDialog`** (`PostCard`, `CommentItem`, `ProfilePage`, `ReelsPage`) | `POST /api/v1/moderation/reports/` | `moderation_report`; `IsAuthenticated` |
| **`MyReportsSection` / `MyReportsPage`** | `GET /api/v1/moderation/reports/my/`, `GET /api/v1/moderation/reports/my/{id}/` | `moderation_report` (excludes `moderator_notes`); `IsAuthenticated` |
| **`AccountSafetyBanner`** | `GET /api/v1/moderation/status/me/` | `moderation_user_state`; `IsAuthenticated` |
| **`ModerationDashboardPage` (Stats)** | `GET /api/v1/moderation/stats/` | `moderation_report`, `moderation_user_state`, `moderation_action`; `IsModeratorOrSuperAdmin` |
| **`ModerationQueueTable` & `ModerationFilters`** | `GET /api/v1/moderation/queue/?status=&reason=&target_type=&assigned_moderator=` | `moderation_report`; `IsModeratorOrSuperAdmin` |
| **`ReportDetailsPanel`** | `GET/PATCH /api/v1/moderation/reports/{id}/`, `POST .../assign\|resolve\|dismiss\|escalate/`, `GET .../users/{id}/history/` | `moderation_report`, `moderation_action`; `IsModeratorOrSuperAdmin` |
| **`ModerationActionDialog`** | `POST /api/v1/moderation/actions/` | `moderation_action`, `moderation_user_state`; `IsModeratorOrSuperAdmin` |
| **`ModerationHistoryTimeline`** | `GET /api/v1/moderation/actions/`, `GET /api/v1/moderation/users/{id}/history/` | `moderation_action`; `IsModeratorOrSuperAdmin` |
| **`ModeratorManagementPanel`** | `GET /api/v1/moderation/moderators/`, `POST /api/v1/moderation/users/{id}/role/`, `GET /api/v1/search/users/` | `accounts_user.is_staff`; `IsSuperAdmin` |
