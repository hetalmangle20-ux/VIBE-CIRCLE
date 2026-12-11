# Reels API (`/api/v1/reels/`)

All endpoints return `{ success, message, data/errors }`.

| Endpoint | Method | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/reels/feed/` | `GET` | `AllowAny` | Cursor-paginated public Reels feed (`?hashtag=`, `?username=`, `?page_size=`). Excludes private, deleted, and non-ready reels. |
| `/api/v1/reels/` | `POST` | `IsAuthenticated` | Upload a new Reel (`multipart/form-data`: `video_file` [mp4/mov/webm, <=100 MB], optional `thumbnail` [jpg/png/webp/gif, <=10 MB], `title`, `caption`, `audio_track`, `duration`, `aspect_ratio`, `visibility`, `allow_comments`). |
| `/api/v1/reels/{id}/` | `GET` | `AllowAny` (respects privacy) | Retrieve reel details. |
| `/api/v1/reels/{id}/` | `PATCH` | `IsReelOwner` | Update `title`, `caption`, `audio_track`, `visibility`, `allow_comments` and re-sync hashtags. |
| `/api/v1/reels/{id}/` | `DELETE` | `IsReelOwner` | Soft-delete reel and remove managed media files. |
| `/api/v1/reels/{id}/like/` | `POST`, `DELETE` | `IsAuthenticated` | Idempotent like / unlike. |
| `/api/v1/reels/{id}/save/` | `POST`, `DELETE` | `IsAuthenticated` | Idempotent save / unsave bookmark. |
| `/api/v1/reels/{id}/share/` | `POST` | `AllowAny` | Record share event and increment `shares_count`. |
| `/api/v1/reels/{id}/view/` | `POST` | `AllowAny` | Record deduplicated view (1-hour window per user or IP/UA hash) with optional `watch_duration`. |
| `/api/v1/reels/{id}/comments/` | `GET`, `POST` | `AllowAny` (GET), `IsAuthenticated` (POST) | List paginated top-level comments with replies, or add comment/reply (`parent_comment`). Enforces `allow_comments`. |
| `/api/v1/reels/comments/{id}/` | `DELETE` | `IsReelCommentOwner` | Soft-delete comment (comment author or reel owner). |
| `/api/v1/reels/saved/` | `GET` | `IsAuthenticated` | List authenticated user's saved reels. |
| `/api/v1/reels/user/{username}/` | `GET` | `AllowAny` (respects privacy) | List reels by username (returns `403` if target profile is private and viewer is not owner). |
