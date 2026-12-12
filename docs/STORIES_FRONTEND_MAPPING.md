# Stories Frontend-to-Backend Mapping

## 1. Frontend Component Audit (`frontend/src/features/stories/`, `ProfilePage.tsx`)

| UI Element / Interaction | File | Current State | Backend Endpoint | DB Tables & Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Stories Tray (`StoriesBar`)** | `StoriesBar.tsx`, `storyService.ts` | Reads `MOCK_STORIES` / in-memory `storiesStore` | `GET /api/v1/stories/feed/` (grouped by user with `seen` flag) | `stories_story`, `stories_story_view`; excludes `expires_at <= now()` |
| **Create Story Modal ("Add to Your Story")** | `StoriesBar.tsx` | Selects preset image + `caption`, prepends locally | `POST /api/v1/stories/` (multipart `media_file` + `caption`) | `stories_story` (`expires_at = now + 24h`); `IsAuthenticated` |
| **Story Viewer (`StoryViewer`)** | `StoryViewer.tsx` | Renders `slides[]`, progress bars, tap/swipe/keyboard nav | `GET /api/v1/stories/user/{username}/`, `GET /api/v1/stories/{id}/` | `stories_story`; respects `visibility` & `UserProfile.is_private` |
| **Mark Story Seen (`onMarkSeen`)** | `StoryViewer.tsx`, `StoriesBar.tsx` | Updates `seen: true` in memory | `POST /api/v1/stories/{id}/view/` | `stories_story_view`, `stories_story.views_count`; `IsAuthenticated` |
| **Profile Story Highlights (`HIGHLIGHTS`, `New`)** | `ProfilePage.tsx` | Hardcoded `HIGHLIGHTS` array + demo toast on `New` | `GET / POST /api/v1/stories/highlights/` | `stories_story_highlight`, `stories_story_highlight_item` |

## 2. Backend Capabilities Beyond Current UI (Documented Enhancements)
- **Video Stories:** `media_type='video'` validated via `validate_video_file`.
- **Story Viewers List:** `GET /api/v1/stories/{id}/viewers/` (strictly owner-only).
- **Story Reactions & Replies:** `POST /api/v1/stories/{id}/reactions/` and `POST /api/v1/stories/{id}/replies/`.
- **Delete Own Story:** `DELETE /api/v1/stories/{id}/` (`IsStoryOwner`).
