# Social Connections Frontend-to-Backend Mapping

## 1. Frontend Component Audit

| UI Element / Interaction | File | Current State | Backend Endpoint | DB Tables & Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Follow / Unfollow Button** | `FollowButton.tsx`, `ProfilePage.tsx`, `UserCard.tsx`, `PostCard.tsx`, `ReelsPage.tsx` | Toggles `followingIds` in `AuthContext` / `localStorage` | `POST / DELETE /api/v1/social/users/{user_id}/follow/` | `social_follow` (public) or `social_follow_request` (private); `IsAuthenticated` |
| **Follow Status Indicator** | `FollowButton.tsx`, `ProfilePage.tsx` | Checks `followingIds.includes(userId)` | `GET /api/v1/social/users/{user_id}/status/` | `social_follow`, `social_follow_request`, `social_user_block` |
| **Followers / Following Counts** | `ProfilePage.tsx`, `ProfileStats.tsx`, `UserCard.tsx` | Static mock numbers | `GET /api/v1/social/users/{user_id}/followers/`, `/following/` + `UserProfile` counters | `social_follow`, `profiles_user_profile` |
| **Follow Requests Row** | `NotificationsPage.tsx` | Links to mock profile | `GET /api/v1/social/follow-requests/`, `POST .../accept/`, `POST .../reject/`, `DELETE .../` | `social_follow_request`; `IsAuthenticated` |
| **Suggested Creators** | `RightSidebar.tsx`, `ExplorePage.tsx` | Reads `MOCK_USERS` | `GET /api/v1/social/suggestions/` | `accounts_user`, `profiles_user_profile`, `social_follow`, `social_user_block` |
| **Private Account Setting** | `SettingsPage.tsx` (`Privacy` tab) | `localStorage` toggle | `PATCH /api/v1/profiles/me/` (`is_private`) | `profiles_user_profile.is_private` |

## 2. Backend Capabilities Beyond Current UI
- **User Blocking:** `POST / DELETE /api/v1/social/users/{user_id}/block/` and `GET /api/v1/social/blocked/` with bidirectional isolation across Profiles, Messaging, Posts, Reels, and Stories.
