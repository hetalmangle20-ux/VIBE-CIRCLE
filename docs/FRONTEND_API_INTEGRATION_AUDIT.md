# Frontend API Integration Audit (Pre-Phase 12.1 Baseline)

## 1. Feature Integration Status (Baseline before Phase 12.1)

| Feature / Page | Baseline Status | Current Data Source | Backend API Ready | Target Status in Phase 12.1 |
| :--- | :--- | :--- | :--- | :--- |
| **Auth (`LoginPage`, `RegisterPage`, `AuthContext`)** | Partially integrated | `LoginPage` & `AuthContext` call `/auth/login/`, `/auth/register/`, `/auth/me/`, `/auth/logout/`; `ForgotPasswordPage`, `ResetPasswordPage`, `EmailVerificationPage` still simulated | Yes (`/api/v1/auth/*`) | Fully integrated |
| **Moderation & Safety (`ModerationDashboardPage`, `MyReportsPage`, `ReportDialog`)** | Fully integrated | `/api/v1/moderation/*` | Yes (`/api/v1/moderation/*`) | Fully integrated (+ Story/Message/Community reporting) |
| **HomePage & Posts (`useFeed`, `PostCard`, `CreatePostPage`)** | Mock data only | `feedService.ts` + `mockData.ts` + `localStorage` | Yes (`/api/v1/posts/*`) | Fully integrated |
| **Stories (`StoriesBar`, `StoryViewer`)** | Mock data only | `storyService.ts` + `mockStories.ts` | Yes (`/api/v1/stories/*`) | Fully integrated (+ Story reporting, creation, reactions, replies, deletion, highlights) |
| **Profile & Social (`ProfilePage`, `FollowButton`, `UserCard`)** | Mock data only | `ALL_USERS` in `mockData.ts` + `localStorage` `followingIds` | Yes (`/api/v1/profiles/*`, `/api/v1/social/*`) | Fully integrated |
| **Reels (`ReelsPage`)** | Mock data only | `MOCK_REELS` in `mockReels.ts` | Yes (`/api/v1/reels/*`) | Fully integrated |
| **Messages (`MessagesPage`)** | Mock data only | `MOCK_CONVERSATIONS` in `mockMessages.ts` | Yes (`/api/v1/messaging/*`) | Fully integrated (REST + polling; no WebSocket server configured) |
| **Communities** | Not implemented in UI | No frontend feature folder yet | Yes (`/api/v1/communities/*`) | Fully integrated (`/communities` + `/communities/:slug`) |
| **Notifications (`NotificationsPage`, `Sidebar` badge)** | Mock data only | `MOCK_NOTIFICATIONS` + `localStorage` | Yes (`/api/v1/notifications/*`) | Fully integrated |
| **Explore (`ExplorePage`)** | Mock data only | `MOCK_EXPLORE_ITEMS` + `MOCK_USERS` | Yes (`/api/v1/search/discovery/`, `/api/v1/search/*`) | Fully integrated |
| **Search (`SearchPage`)** | Mock data only | `searchService.ts` filtering `mockData.ts` | Yes (`/api/v1/search/*`) | Fully integrated |
| **Settings (`SettingsPage`)** | Partially integrated | `Safety & Reports` tab integrated; Account/Privacy/Notifications/Security tabs use `localStorage` / demo simulation | Yes (`/api/v1/profiles/me/`, `/api/v1/auth/change-password/`, `/api/v1/notifications/preferences/`) | Fully integrated |

## 2. Key Architectural Findings
- `frontend/src/services/api/apiClient.ts` handles JSON requests, JWT Bearer headers, single-flight refresh, and `{ success, message, data, errors }` envelopes, but needs `FormData` support (omitting `Content-Type` so the browser sets multipart boundary) for media uploads (`posts`, `profiles`, `reels`, `stories`, `messaging`, `communities`).
- No external query library (`@tanstack/react-query`) is installed; the project uses React hooks + `apiClient` + `AUTH_CLEARED_EVENT` for cache invalidation on logout/account switch.
- Real-time WebSockets (`django-channels` / Redis) are not active in the backend; `MessagesPage` and `Notifications` unread badges will use REST + documented interval polling (`10s` / `30s`) while clearly avoiding any false real-time claims.
