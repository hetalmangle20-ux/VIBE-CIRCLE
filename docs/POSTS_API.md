# Posts API (`/api/v1/posts/`)

All endpoints return `{ success, message, data/errors }`.

| Endpoint | Method | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/posts/feed/` | `GET` | `AllowAny` | Cursor-paginated Home Feed (`?tab=for_you\|following`, `?hashtag=`, `?username=`, `?post_type=`, `?page_size=`). |
| `/api/v1/posts/` | `POST` | `IsAuthenticated` | Create text, image, video, or multi-media post (`multipart/form-data` or JSON). Extracts `#hashtags` and `@mentions`, updates `UserProfile.posts_count`. |
| `/api/v1/posts/{id}/` | `GET` | `AllowAny` (respects privacy) | Retrieve post details. |
| `/api/v1/posts/{id}/` | `PATCH` | `IsPostOwner` | Update `content`, `location`, `visibility`, `allow_comments`, or reorder `media_order`. |
| `/api/v1/posts/{id}/` | `DELETE` | `IsPostOwner` | Soft-delete post, remove managed media, and decrement `UserProfile.posts_count`. |
| `/api/v1/posts/user/{username}/` | `GET` | `AllowAny` (respects privacy) | List posts by username (`403` if private profile). |
| `/api/v1/posts/saved/` | `GET` | `IsAuthenticated` | List authenticated user's saved posts. |
| `/api/v1/posts/{id}/like/` | `POST`, `DELETE` | `IsAuthenticated` | Idempotent like / unlike. |
| `/api/v1/posts/{id}/save/` | `POST`, `DELETE` | `IsAuthenticated` | Idempotent save / unsave bookmark. |
| `/api/v1/posts/{id}/share/` | `POST` | `AllowAny` | Record share event and increment `shares_count`. |
| `/api/v1/posts/{id}/comments/` | `GET`, `POST` | `AllowAny` (GET), `IsAuthenticated` (POST) | List paginated top-level comments with replies, or add comment/reply (`parent_comment`). Enforces `allow_comments`. |
| `/api/v1/posts/comments/{id}/` | `PATCH`, `DELETE` | `IsPostCommentOwner` | Edit own comment (`PATCH`) or soft-delete comment (`DELETE`, author or post owner). |
