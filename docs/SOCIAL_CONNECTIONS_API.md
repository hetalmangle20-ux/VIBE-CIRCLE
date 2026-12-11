# Social Connections API (`/api/v1/social/`)

All endpoints require `Authorization: Bearer <access_token>` and return `{ success, message, data/errors }`.

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/v1/social/users/{user_id}/follow/` | `POST` | Follow a public user immediately (`status: "following"`) or send/reopen a pending request for a private user (`status: "requested"`). |
| `/api/v1/social/users/{user_id}/follow/` | `DELETE` | Unfollow user or cancel pending outgoing follow request. |
| `/api/v1/social/users/{user_id}/status/` | `GET` | Relationship status (`is_following`, `is_followed_by`, `outgoing_request_status`, `incoming_request_status`, `is_blocked`, `is_blocked_by`). |
| `/api/v1/social/users/{user_id}/followers/` | `GET` | Paginated followers list (respects private profiles & blocks). |
| `/api/v1/social/users/{user_id}/following/` | `GET` | Paginated following list (respects private profiles & blocks). |
| `/api/v1/social/follow-requests/` | `GET` | Paginated pending follow requests (`?direction=incoming\|outgoing`). |
| `/api/v1/social/follow-requests/{id}/accept/` | `POST` | Accept pending incoming follow request (target user only). |
| `/api/v1/social/follow-requests/{id}/reject/` | `POST` | Reject pending incoming follow request (target user only). |
| `/api/v1/social/follow-requests/{id}/` | `DELETE` | Cancel pending outgoing follow request (requester only). |
| `/api/v1/social/users/{user_id}/block/` | `POST`, `DELETE` | Block or unblock a user. Blocking severs follow/request links in both directions. |
| `/api/v1/social/blocked/` | `GET` | Paginated list of users blocked by the authenticated user. |
| `/api/v1/social/suggestions/` | `GET` | Paginated suggested creators (excluding self, already-followed, and blocked users). |
