# Search & Discovery Frontend-to-Backend Mapping

## 1. Frontend Component Audit (`SearchPage.tsx`, `ExplorePage.tsx`, `Hashtag.tsx`, `searchService.ts`)

| UI Element / Interaction | File | Current State | Backend Endpoint | DB Models & Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Global Search (`All` tab)** | `SearchPage.tsx` | Calls `searchService` on `ALL_USERS`, `INITIAL_POSTS`, `TRENDING_HASHTAGS` | `GET /api/v1/search/?q=` | `User`, `Post`, `Reel`, `Community`, `PostHashtag`, `ReelHashtag`; enforces blocks & privacy |
| **Creators Tab** | `SearchPage.tsx` | `searchService.searchUsers()` | `GET /api/v1/search/users/?q=` | `accounts_user`, `profiles_user_profile`, `social_follow`, `social_user_block` |
| **Posts Tab** | `SearchPage.tsx` | `searchService.searchPosts()` | `GET /api/v1/search/posts/?q=` | `posts_post`, `posts_hashtag`; visibility & block enforced |
| **Hashtags Tab & `<Hashtag />` Link** | `SearchPage.tsx`, `Hashtag.tsx` | `searchService.searchHashtags()` / `/search?q=%23tag` | `GET /api/v1/search/hashtags/?q=` | `posts_hashtag`, `reels_hashtag` (unified selector) |
| **Recent Searches (`localStorage`)** | `SearchPage.tsx` | `vc_recent_searches` (save, remove one, clear all) | `GET / POST / DELETE /api/v1/search/recent/`, `DELETE /api/v1/search/recent/{id}/` | `search_recent_search`; `IsAuthenticated` (own only) |
| **Trending Now & Explore Grid** | `SearchPage.tsx`, `ExplorePage.tsx` | `TRENDING_HASHTAGS`, `MOCK_EXPLORE_ITEMS`, `MOCK_USERS` | `GET /api/v1/search/discovery/` | Aggregated from public `Post`, `Reel`, `PostHashtag`/`ReelHashtag`, `Community`, `User` |

## 2. Backend Capabilities Beyond Current UI
- **Reels Search & Community Search:** `GET /api/v1/search/reels/?q=` and `GET /api/v1/search/communities/?q=` (also included in global `GET /api/v1/search/?q=`).
- **Fast Autocomplete Suggestions:** `GET /api/v1/search/suggestions/?q=`.
