# Communities API (`/api/v1/communities/`)

All endpoints return `{ success, message, data/errors }`.

| Endpoint | Method | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/communities/` | `GET` | `AllowAny` | Paginated list of active public communities (+ private communities where viewer is an active member). Supports `?search=`, `?category=`, `?privacy=`. |
| `/api/v1/communities/` | `POST` | `IsAuthenticated` | Create a community (`name`, optional `slug`, `description`, `privacy`, `category`, `rules[]`). Creator becomes `owner`. |
| `/api/v1/communities/{slug}/` | `GET` | `AllowAny` (member required if private) | Retrieve community details. |
| `/api/v1/communities/{slug}/` | `PATCH` | `owner` or `admin` | Update `name`, `description`, `privacy`, `category`, `rules`. |
| `/api/v1/communities/{slug}/` | `DELETE` | `owner` only | Soft-deactivate community (`is_active=False`). |
| `/api/v1/communities/{slug}/media/` | `POST` | `owner` or `admin` | Upload `avatar` and/or `cover_image` (Pillow-validated). |
| `/api/v1/communities/{slug}/join/` | `POST` | `IsAuthenticated` | Join public community or submit pending join request for private community (banned users receive `403`). |
| `/api/v1/communities/{slug}/leave/` | `POST` | `IsAuthenticated` | Leave community (owners cannot leave without deactivating). |
| `/api/v1/communities/{slug}/members/` | `GET` | `AllowAny` (member required if private) | Paginated active members list. |
| `/api/v1/communities/{slug}/members/{user_id}/remove/` | `POST` | `moderator`+ (higher rank) | Remove a lower-ranked member. Cannot remove `owner`. |
| `/api/v1/communities/{slug}/members/{user_id}/ban/` | `POST` | `moderator`+ (higher rank) | Ban a lower-ranked member. Cannot ban `owner`. |
| `/api/v1/communities/{slug}/members/{user_id}/role/` | `POST` | `owner` only | Assign `admin`, `moderator`, or `member` role. |
| `/api/v1/communities/{slug}/requests/` | `GET` | `moderator`+ | Paginated pending join requests for private community. |
| `/api/v1/communities/{slug}/requests/{id}/approve/` | `POST` | `moderator`+ | Approve join request and add active member. |
| `/api/v1/communities/{slug}/requests/{id}/reject/` | `POST` | `moderator`+ | Reject join request. |
| `/api/v1/communities/{slug}/posts/` | `GET`, `POST` | `GET`: public/member; `POST`: active member | Cursor-paginated community feed or publish a post inside the community (reuses `posts.Post`). |
