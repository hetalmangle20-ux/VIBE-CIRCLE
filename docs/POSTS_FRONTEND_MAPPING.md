# Posts Frontend-to-Backend Mapping

## 1. Frontend Component Audit (`frontend/src/features/feed/`, `create/`, `profile/`, `shared/`)

| UI Element / Interaction | File | Current State | Backend Endpoint | DB Tables & Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Home Feed (`For You` / `Following`)** | `HomePage.tsx` | Reads `useFeed()` / `INITIAL_POSTS` | `GET /api/v1/posts/feed/?tab=for_you\|following` | `posts_post`, `posts_post_media`, `posts_hashtag`; cursor-paginated |
| **Create Post (`Photo`/`Video`, `caption`, `hashtags`, `location`, `visibility`)** | `CreatePostPage.tsx` | Simulated upload progress + `localStorage` | `POST /api/v1/posts/` (multipart `media[]` or text-only) | `posts_post`, `posts_post_media`, `posts_hashtag`, `posts_post_mention`; `IsAuthenticated` |
| **Post Card & Options Menu (`Delete post`)** | `PostCard.tsx` | Local state delete | `GET / PATCH / DELETE /api/v1/posts/{id}/` | `posts_post`; `IsPostOwner` for PATCH/DELETE |
| **Like / Unlike Post** | `PostActions.tsx` | `localStorage` toggle | `POST / DELETE /api/v1/posts/{id}/like/` | `posts_post_like`, `posts_post.likes_count`; `IsAuthenticated` |
| **Bookmark / Save Post** | `PostActions.tsx` | `localStorage` toggle | `POST / DELETE /api/v1/posts/{id}/save/` | `posts_post_save`, `posts_post.saves_count`; `IsAuthenticated` |
| **Share Post** | `PostCard.tsx`, `PostActions.tsx` | Copies `/?post={id}` + toast | `POST /api/v1/posts/{id}/share/` | `posts_post_share`, `posts_post.shares_count` |
| **Comments Section** | `CommentSection.tsx`, `CommentItem.tsx` | Local state append | `GET / POST /api/v1/posts/{id}/comments/`, `PATCH / DELETE /api/v1/posts/comments/{id}/` | `posts_post_comment`; `IsAuthenticated`, enforces `allow_comments` |
| **Profile Posts Tab** | `ProfilePage.tsx` | Filters feed by `author.id` | `GET /api/v1/posts/user/{username}/` | `posts_post`; respects `UserProfile.is_private` |
| **Profile Saved Tab** | `ProfilePage.tsx` | Filters bookmarked posts | `GET /api/v1/posts/saved/` | `posts_post_save`; `IsAuthenticated` (own saved posts) |

## 2. Backend Capabilities Beyond Current UI (Documented Enhancements)
- **Multi-image upload & media reordering:** `media[]` positional ordering + `PATCH /api/v1/posts/{id}/` `media_order`.
- **Edit post & edit/delete comments + nested comment replies:** `PATCH /api/v1/posts/{id}/`, `PATCH / DELETE /api/v1/posts/comments/{id}/`, `parent_comment` on comment creation.
- **User mentions:** Automatic `@username` extraction into `posts_post_mention`.
