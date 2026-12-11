# Profile Frontend-to-Backend Mapping

| Frontend Component / Page | File | UI Fields & Actions | Backend Endpoint |
| :--- | :--- | :--- | :--- |
| **Profile Page** | `src/features/profile/pages/ProfilePage.tsx` | View own (`/profile`) or another user (`/profile/:username`): `avatar`, `displayName`, `username`, `verified`, `bio`, `website`, `location`, `postsCount`, `followersCount`, `followingCount` | `GET /api/v1/profiles/me/` or `GET /api/v1/profiles/{username}/` |
| **Edit Profile Modal** | `src/features/profile/pages/ProfilePage.tsx` | `displayName`, `bio`, `location`, `website` -> `Save Changes` | `PATCH /api/v1/profiles/me/` |
| **Settings — Account Tab** | `src/features/settings/pages/SettingsPage.tsx` | `displayName`, `username`, `bio` (+ `email` display) -> `Save Account Changes` | `PATCH /api/v1/profiles/me/` |
| **Settings — Privacy Tab** | `src/features/settings/pages/SettingsPage.tsx` | `privateAccount` (`is_private`), `showActivityStatus` (`show_activity_status`) toggles | `PATCH /api/v1/profiles/me/` |
| **Avatar Upload / Remove** | `ProfilePage.tsx` / `Avatar` (planned UI trigger) | Upload or delete profile avatar image | `POST / DELETE /api/v1/profiles/me/avatar/` |
| **Cover Image Upload / Remove** | `User.coverImage` (`src/types/user.ts`, planned UI trigger) | Upload or delete profile cover image | `POST / DELETE /api/v1/profiles/me/cover/` |
| **User Profile Preview (`UserCard`)** | `src/components/shared/UserCard/UserCard.tsx` | `avatar`, `displayName`, `username`, `verified`, `isOnline`, `role`, `bio`, `followersCount`, `postsCount` | `GET /api/v1/profiles/{username}/` |
| **Profile Stats (`ProfileStats`)** | `src/components/shared/ProfileStats/ProfileStats.tsx` | `postsCount`, `followersCount`, `followingCount` | Included in profile response |
