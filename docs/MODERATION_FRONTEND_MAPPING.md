# Moderation & Security Frontend-to-Backend Mapping

## 1. Frontend Audit Summary
- **Post Reporting (`PostCard.tsx`):** Options dropdown contains `Report post` (`Flag` icon) which currently triggers a demo toast (`Report submitted for review`).
- **Privacy & Security (`SettingsPage.tsx`):** `Privacy` tab (`privateAccount`, `showActivityStatus`, `allowTagging`) and `Security` tab (`changePassword`, `logout`).
- **Creator Dashboard (`DashboardPage.tsx`):** Creator analytics dashboard only (no admin moderation queue UI exists yet).
- **Blocking (`apps.social`):** Backend block/unblock is implemented; frontend UI triggers are pending integration.

## 2. UI-to-API Mapping

| UI Component / Role | Current State | Backend Endpoint | Models & Permissions |
| :--- | :--- | :--- | :--- |
| **Report Post (`PostCard.tsx`) & Future Report Modals** | Demo toast | `POST /api/v1/moderation/reports/` | `moderation_report`; `IsAuthenticated` |
| **My Submitted Reports (Future User Safety View)** | Not in UI yet | `GET /api/v1/moderation/reports/my/`, `GET /api/v1/moderation/reports/my/{id}/` | `moderation_report` (excludes `moderator_notes`); `IsAuthenticated` |
| **Moderator Queue & Review** | Not in UI yet | `GET /api/v1/moderation/queue/`, `GET/PATCH /reports/{id}/`, `POST .../assign\|resolve\|dismiss\|escalate/` | `moderation_report`; `IsModeratorOrSuperAdmin` |
| **Moderation Actions & Audit History** | Not in UI yet | `GET / POST /api/v1/moderation/actions/`, `GET /api/v1/moderation/users/{id}/history/` | `moderation_action`, `moderation_user_state`; `IsModeratorOrSuperAdmin` |
| **Role Management (SuperAdmin)** | Not in UI yet | `POST /api/v1/moderation/users/{id}/role/` | `accounts_user.is_staff`; `IsSuperAdmin` |
