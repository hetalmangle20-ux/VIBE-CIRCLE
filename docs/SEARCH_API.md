# Search & Discovery API (`/api/v1/search/`)

All endpoints return `{ success, message, data/errors }`. Queries are trimmed and capped at 100 characters (`400 Bad Request` if exceeded).

| Endpoint | Method | Auth | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/search/?q=` | `GET` | `AllowAny` | Global search returning `users`, `posts`, `reels`, `communities`, and `hashtags` (`?limit=5`, max 20). |
| `/api/v1/search/users/?q=` | `GET` | `AllowAny` | Paginated user search (username, display_name, public bio). Excludes blocked users; hides private bios from non-followers. |
| `/api/v1/search/posts/?q=` | `GET` | `AllowAny` | Paginated post search (caption, hashtags, location, author; optional `?post_type=`). |
| `/api/v1/search/reels/?q=` | `GET` | `AllowAny` | Paginated reel search (title, caption, audio_track, hashtags, author). |
| `/api/v1/search/communities/?q=` | `GET` | `AllowAny` | Paginated community search (name, description, category; optional `?category=`). Excludes private & banned communities. |
| `/api/v1/search/hashtags/?q=` | `GET` | `AllowAny` | Unified hashtag search merging `PostHashtag` and `ReelHashtag` counts. |
| `/api/v1/search/suggestions/?q=` | `GET` | `AllowAny` | Fast autocomplete suggestions (`users`, `hashtags`, `communities`). |
| `/api/v1/search/discovery/` | `GET` | `AllowAny` | Public discovery sections (`suggested_users`, `popular_posts`, `popular_reels`, `trending_hashtags`, `recommended_communities`). |
| `/api/v1/search/recent/` | `GET`, `POST`, `DELETE` | `IsAuthenticated` | List (up to 20), save/bump (`query`), or clear all private recent searches. |
| `/api/v1/search/recent/{id}/` | `DELETE` | `IsAuthenticated` | Delete a single recent search (owner only). |
