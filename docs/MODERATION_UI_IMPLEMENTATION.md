# Phase 12: Moderation Frontend & Admin Dashboard Implementation

## 1. Architecture Overview
- **API Client:** `frontend/src/services/api/apiClient.ts` wraps `fetch` against `VITE_API_BASE_URL` (default `/api/v1` via Vite proxy), attaches `Authorization: Bearer <access>`, performs single-flight JWT refresh via `/auth/token/refresh/`, parses `{ success, message, data, errors }`, and clears client auth/caches on `401` or logout.
- **Auth & Role Hydration:** `frontend/src/context/AuthContext.tsx` hydrates `isStaff` (`isModerator`) and `isSuperuser` (`isSuperAdmin`) from `GET /api/v1/auth/me/`. Frontend `RoleGuard` is strictly UX-only; Django REST Framework permissions remain the authoritative enforcement boundary.
- **Feature Module:** `frontend/src/features/moderation/`
  - `types/moderation.types.ts`
  - `utils/moderationLabels.ts`
  - `services/moderationService.ts`
  - `hooks/useModeration.ts`
  - `components/`: `ReportDialog`, `ReportStatusBadge`, `MyReportsSection`, `AccountSafetyBanner`, `ModerationFilters`, `ModerationQueueTable`, `ModerationHistoryTimeline`, `ModerationActionDialog`, `ReportDetailsPanel`, `ModeratorManagementPanel`, `RoleGuard`
  - `pages/`: `MyReportsPage`, `ModerationDashboardPage`

## 2. Frontend Routes
- `/settings` (`Safety & Reports` tab) and `/settings/reports` (`MyReportsPage`): User-facing account restriction status (`GET /api/v1/moderation/status/me/`) and submitted reports (`GET /api/v1/moderation/reports/my/`).
- `/admin/moderation` (`ModerationDashboardPage` wrapped in `RoleGuard requiredRole="moderator"`): Moderator & SuperAdmin dashboard with aggregated stats, server-paginated/filtered report queue, report investigation drawer, action issuance dialog, audit history tab, and SuperAdmin-only Moderator Roles tab.

## 3. Supported Report Targets in UI
Backend supports: `user`, `post`, `reel`, `story`, `post_comment`, `reel_comment`, `message`, `community`.
Integrated UI triggers:
- **Posts** (`PostCard.tsx` -> `target_type="post"`)
- **Post Comments** (`CommentItem.tsx` -> `target_type="post_comment"`)
- **User Profiles** (`ProfilePage.tsx` -> `target_type="user"`)
- **Reels** (`ReelsPage.tsx` -> `target_type="reel"`)

## 4. Workflows
- **User Reporting:** User opens `ReportDialog` -> selects backend-allowed reason + optional description -> `POST /api/v1/moderation/reports/` -> duplicate submission blocked while in flight -> toast + close on success.
- **Moderator Queue & Enforcement:** Moderator filters/paginates queue -> claims (`POST .../assign/`) or opens `ReportDetailsPanel` -> updates private `moderator_notes` / public `resolution_details` -> transitions via `Resolve` / `Dismiss` / `Escalate` with `ConfirmationDialog` -> optionally opens `ModerationActionDialog` -> reviews summary -> `POST /api/v1/moderation/actions/`.
- **SuperAdmin Role Management:** SuperAdmin searches users via `GET /api/v1/search/users/` or views current moderators via `GET /api/v1/moderation/moderators/` -> grants/revokes `is_staff` via `POST /api/v1/moderation/users/{id}/role/` with confirmation.

## 5. Known Limitations
- Feed/Profile/Reels/Messages/Stories pages in the existing frontend still read mock data for primary content lists (`mockData.ts`, `mockReels.ts`, `mockMessages.ts`, `mockStories.ts`), while Moderation, Auth login/session sync, and Safety/Admin endpoints are connected to `/api/v1/`.
- Stories, Messages, and Communities do not yet have dedicated report trigger buttons in the existing mock UI components (documented as future UI wiring).
