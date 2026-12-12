# Stories API (`/api/v1/stories/`)

All endpoints return `{ success, message, data/errors }`. Expired stories (`expires_at <= now()`) are automatically excluded.

| Endpoint | Method | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/stories/feed/` | `GET` | `AllowAny` | Active stories grouped by creator (`StoryGroup` format with `seen` & `slides[]`). |
| `/api/v1/stories/` | `POST` | `IsAuthenticated` | Upload image or video story (`multipart/form-data`: `media_file`, `caption`, `visibility`, `allow_replies`). Backend sets 24h `expires_at`. |
| `/api/v1/stories/{id}/` | `GET` | `AllowAny` (respects privacy) | Retrieve active story details (`404` if expired/deleted, `403` if private). |
| `/api/v1/stories/{id}/` | `DELETE` | `IsStoryOwner` | Soft-delete own story and remove unhighlighted local media. |
| `/api/v1/stories/user/{username}/` | `GET` | `AllowAny` (respects privacy) | List active stories for a user (`403` if private profile). |
| `/api/v1/stories/{id}/view/` | `POST` | `IsAuthenticated` | Record unique story view (idempotent per user). |
| `/api/v1/stories/{id}/viewers/` | `GET` | `IsStoryOwner` | Paginated list of story viewers (strictly owner-only). |
| `/api/v1/stories/{id}/reactions/` | `POST` | `IsAuthenticated` | Set/update emoji reaction (`emoji`). |
| `/api/v1/stories/{id}/replies/` | `POST` | `IsAuthenticated` | Send reply (`content`) if `allow_replies=True`. |
| `/api/v1/stories/highlights/` | `GET`, `POST` | `AllowAny` (GET), `IsAuthenticated` (POST) | List user highlights (`?username=`) or create a highlight (`title`, `story_ids[]`, `cover_image`). |
