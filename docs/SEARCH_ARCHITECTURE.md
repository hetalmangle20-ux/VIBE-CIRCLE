# Search & Discovery Architecture

## 1. Zero Model Duplication
- `apps.search` introduces only `RecentSearch` (`search_recent_search`) for authenticated user search history.
- All entity searches reuse `accounts.User`, `posts.Post`, `posts.PostHashtag`, `reels.Reel`, `reels.ReelHashtag`, and `communities.Community`.

## 2. Privacy & Security Enforcement
- **Private Profiles:** User search never matches against or exposes `bio` on `is_private=True` profiles unless the viewer is the owner or an approved follower.
- **Bidirectional Blocks:** `get_blocked_user_ids` excludes blocked users across user, post, reel, and discovery queries.
- **Content Visibility:** Post and reel searches delegate directly to `get_posts_feed_queryset` and `get_reels_feed_queryset` (excluding deleted, processing, private, and private-community content).
- **Communities:** Banned users cannot discover communities they are banned from.
- **Discovery Isolation:** `GET /api/v1/search/discovery/` strictly queries public-only posts/reels (`viewer=None` base) and excludes the requesting user's own content.

## 3. MySQL Performance & Future Scaling
- Uses `icontains` / `select_related` / `prefetch_related` / `Exists` annotations with deterministic tie-breakers (`-id`).
- For future high-scale full-text search, MySQL `FULLTEXT` indexes or an external search engine (Meilisearch / OpenSearch) can be introduced behind `apps.search.selectors` without changing API contracts.
