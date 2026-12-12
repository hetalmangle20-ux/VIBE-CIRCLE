# Reels Frontend-to-Backend Mapping

## 1. Frontend Component Audit (`frontend/src/features/reels/`, `ProfilePage.tsx`)

| UI Element / Interaction | File | Current State | Backend Endpoint | DB Tables & Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Reels Vertical Feed** | `ReelsPage.tsx` | Reads `MOCK_REELS` array | `GET /api/v1/reels/feed/` (cursor-paginated) | `reels_reel`, `accounts_user`, `profiles_user_profile`; excludes private/deleted/non-ready reels |
| **Creator Info & Audio Track** | `ReelsPage.tsx` | `author.username`, `author.verified`, `author.location`, `audioTrack`, `caption` | Included in Reel serializer | `accounts_user`, `profiles_user_profile`, `reels_reel.audio_track` |
| **Hashtags in Caption** | `ReelsPage.tsx`, `mockReels.ts` | Inline `#tags` in caption | Extracted on create/update + `GET /api/v1/reels/feed/?hashtag=` | `reels_hashtag`, `reels_reel_hashtags` |
| **Like / Unlike Button** | `ReelsPage.tsx` | Local `useState` toggle | `POST / DELETE /api/v1/reels/{id}/like/` | `reels_reel_like`, `reels_reel.likes_count`; `IsAuthenticated` |
| **Comments Modal & Post Comment** | `ReelsPage.tsx` | Increments `commentsCount` locally | `GET / POST /api/v1/reels/{id}/comments/`, `DELETE /api/v1/reels/comments/{id}/` | `reels_reel_comment`; `IsAuthenticated` (for POST/DELETE), checks `allow_comments` |
| **Save / Bookmark Button** | `ReelsPage.tsx` | Local `useState` toggle + toast | `POST / DELETE /api/v1/reels/{id}/save/` | `reels_reel_save`, `reels_reel.saves_count`; `IsAuthenticated` |
| **Share / Repost Button** | `ReelsPage.tsx` | Copies link / local `reposts` state | `POST /api/v1/reels/{id}/share/` | `reels_reel_share`, `reels_reel.shares_count` |
| **Profile Reels Tab** | `ProfilePage.tsx` | Filters `MOCK_REELS` by `author.id` | `GET /api/v1/reels/user/{username}/` | `reels_reel`; respects `UserProfile.is_private` |
| **Profile Saved Tab** | `ProfilePage.tsx` | Filters bookmarked posts | `GET /api/v1/reels/saved/` | `reels_reel_save`; `IsAuthenticated` (own saved reels) |
| **Reel Upload / Management** | `CreatePostPage.tsx` (Video toggle) / Future Reel Uploader | Simulated progress bar | `POST /api/v1/reels/`, `GET/PATCH/DELETE /api/v1/reels/{id}/` | `reels_reel`; `IsAuthenticated` + `IsReelOwner` |
| **Reel View Tracking** | `ReelsPage.tsx` (Playback) | Not yet tracked | `POST /api/v1/reels/{id}/view/` | `reels_reel_view` (1h deduplication window) |
