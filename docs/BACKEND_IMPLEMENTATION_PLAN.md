# Vibe Circle — Backend Implementation Plan & Architecture Audit

> **Status:** Phase 0 — Initial Architecture & Source Code Audit  
> **Target Stack:** Python + Django + Django REST Framework + MySQL + JWT + Configurable Media Storage (Future: Django Channels + Redis)  
> **Frontend Stack:** React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + React Router 7 + Recharts  

---

## 1. Existing Architecture Audit

### 1.1 Frontend Architecture (`frontend/`)
- **Framework & Tooling:** React `^19.3.1`, TypeScript `~7.0.2`, Vite `^8.4.0`, React Router `^7.18.7`, Tailwind CSS `^4.3.5`, `lucide-react`, `recharts`, `oxlint`.
- **Dev Proxy:** `frontend/vite.config.ts` proxies `/api` to `http://127.0.0.1:8000` (`changeOrigin: true`).
- **State Management:** React Context (`AuthContext`, `ThemeContext`, `UIContext`) + component-local `useState` + `window.localStorage` (`src/services/storage/localStorage.ts`).
- **API Integration:** **None.** Zero `fetch`, `axios`, or `WebSocket` calls exist in `frontend/src/`. All data is served from static mock modules (`src/services/mock/mockData.ts`, `src/features/*/data/mock*.ts`) and `localStorage` keys (`vc_auth_user`, `vc_theme`, `vc_following_ids`, `vc_liked_post_ids`, `vc_bookmarked_post_ids`, `vc_read_notification_ids`, `vc_recent_searches`, `vc_user_posts`, `vc_user_settings`).
- **Media Handling:** **No file upload exists.** All media inputs use preset Unsplash URLs or custom URL strings; `PostMedia`, `MediaViewer`, `ReelsPage`, and `StoryViewer` currently render `<img>` tags (no `<video>` player yet).

### 1.2 Backend Architecture (`backend/`)
- **Current Structure:**
  - `backend/config/`: `settings.py`, `urls.py`, `asgi.py`, `wsgi.py`
  - `backend/api/`: Minimal scaffold with only `health_check` at `GET /api/health/`
  - `backend/manage.py`, `backend/requirements.txt`, `backend/.env.example`, `backend/db.sqlite3`
- **Dependencies (`requirements.txt`):** `Django==6.1.4`, `djangorestframework==3.18.3`, `django-cors-headers==4.9.0`, `python-dotenv==1.2.4`, `asgiref==3.13.0`, `sqlparse==0.6.1`, `tzdata==2026.6`. Missing: MySQL driver (`mysqlclient` or `PyMySQL`), `djangorestframework-simplejwt`, `Pillow`, `drf-spectacular` (OpenAPI/Swagger), `django-filter`, `channels`, `channels-redis`.
- **Database State:** Hardcoded to SQLite (`backend/db.sqlite3`), with `admin`, `auth`, `contenttypes`, and `sessions` migrations already applied. `AUTH_USER_MODEL` is **not** set.
- **Security & Config State:**
  - `REST_FRAMEWORK` sets `DEFAULT_PERMISSION_CLASSES` to `AllowAny` with no authentication classes, pagination, throttling, or exception handler.
  - `SECRET_KEY` falls back to an insecure hardcoded string; `DEBUG` defaults to `True`; no `.env` file exists.
  - No `MEDIA_URL` / `MEDIA_ROOT`, `STATIC_ROOT`, `LOGGING`, or `CHANNEL_LAYERS`.

---

## 2. Frontend Page & Feature Inventory

### 2.1 Pages & Routes (`src/app/router.tsx`, `src/app/routeConfig.ts`)

| Route | Page Component | Auth Required (Target) | Core Features & UI Elements |
| :--- | :--- | :--- | :--- |
| `/` | `HomePage` | Yes (or Public Preview + Auth Actions) | `StoriesBar` (create story modal + `StoryViewer`), `For You` / `Following` feed tabs, `PostCard` list, `Load more` pagination, `RightSidebar` (suggested creators, floating messages pill) |
| `/explore` | `ExplorePage` | Optional / Yes | `SearchInput`, category filter pills, 4-column media grid (`MediaViewer` lightbox), `UserCard` creator grid with `FollowButton` |
| `/search` | `SearchPage` | Optional / Yes | URL `?q=` synced `SearchInput`, recent searches (`localStorage`), trending hashtags, tabs (`all`, `users`, `posts`, `hashtags`) |
| `/reels` | `ReelsPage` | Optional / Yes | Full-viewport 9:16 vertical reel viewer, wheel/touch/arrow navigation, play/pause, mute/unmute, like, comment modal, repost, share, bookmark, follow creator |
| `/messages` | `MessagesPage` | Yes | 2-pane inbox, folder tabs (`primary`, `general`, `requests`), conversation search, notes row, active chat thread, emoji picker, message composer, voice/image buttons (currently demo toasts) |
| `/notifications` | `NotificationsPage` | Yes | Filter pills (`all`, `unread`, `likes`, `comments`, `follows`), `Mark all read` button, `Follow requests` link, `Today` / `This week` grouped notification rows |
| `/create` | `CreatePostPage` | Yes | Photo/Video toggle, preset backdrop picker, custom URL input (needs real file upload), caption, hashtags, location, visibility (`public`, `followers`, `private`), upload progress, live preview |
| `/profile` & `/profile/:username` | `ProfilePage` | `/profile`: Yes; `/:username`: Optional/Yes | Avatar, display name, username, verified badge, bio, website, location, stats (posts/followers/following), `Edit Profile` modal (own) or `Follow` + `Message` (others), story highlights, tabs (`posts`, `reels`, `saved` [own only]), `MediaViewer` |
| `/dashboard` | `DashboardPage` | Yes (Creator/Self) | Date range selector (`7d`, `30d`, `90d`), `insights` / `tools` pills, `StatCard`s (followers, reach, engagement rate, likes, comments, profile visits), Recharts `AreaChart` & `BarChart`, Top Performing Content table |
| `/settings` | `SettingsPage` | Yes | 5 tabs: `account` (displayName, username, email, bio, website, location), `privacy` (toggles), `notifications` (toggles), `appearance` (theme presets), `security` (change password form + logout `ConfirmationDialog`) |
| `/login` | `LoginPage` | Public (Guest) | Email + password form, password visibility toggle, links to `/forgot-password` and `/register` |
| `/register` | `RegisterPage` | Public (Guest) | Display name, username, email, password form -> navigates to `/verify-email` |
| `/forgot-password` | `ForgotPasswordPage` | Public (Guest) | Email input -> sends reset link / confirmation card |
| `/reset-password` | `ResetPasswordPage` | Public (Guest) | New password + confirm password (requires token/uid from reset link) -> `/login` |
| `/verify-email` | `EmailVerificationPage` | Public / Pending | Email verification confirmation + `Resend` verification email button |

### 2.2 Reusable Modals, Drawers, Dropdowns & Shared Actions
- **Layout:** `Sidebar` (10 nav links + `Logout` button), `Topbar` (mobile drawer trigger, quick create, messages/notifications links, user avatar `Dropdown` with View Profile / Settings / Logout), `RightSidebar` (Switch account link, suggested creators `FollowButton`, floating Messages pill), `MobileNavigation` (6-tab bottom bar).
- **Modals & Lightboxes:**
  - `StoriesBar` -> `Modal` ("Add to Your Story": image selection, caption, Share Story) & `StoryViewer` (tap/swipe/keyboard slide navigation).
  - `ReelsPage` -> `Modal` (Reel Comments list + add comment).
  - `ProfilePage` -> `Modal` ("Edit Profile": displayName, username, bio, website, location, avatar).
  - `SettingsPage` -> `ConfirmationDialog` (Logout confirmation).
  - `PostMedia`, `ExplorePage`, `ProfilePage` -> `MediaViewer` (fullscreen image lightbox).
- **PostCard Actions:** Options `Dropdown` (`Copy post link`, `Follow/Unfollow`, `Report post`, `Delete post` for owner), `PostActions` (Like, Comment toggle, Share, Bookmark), `CommentSection` (add comment, view comments).

---

## 3. UI-to-API & UI-to-Database Mapping

### 3.1 Authentication & Account Endpoints (`/api/v1/auth/`)
| UI Flow / Action | Method & Endpoint | Primary DB Tables |
| :--- | :--- | :--- |
| Register (`RegisterPage`) | `POST /api/v1/auth/register/` | `users`, `user_profiles`, `user_settings` |
| Login (`LoginPage`) | `POST /api/v1/auth/login/` | `users` |
| Refresh Token (Silent auth) | `POST /api/v1/auth/token/refresh/` | `users` |
| Logout (`Sidebar`, `Topbar`, `SettingsPage`) | `POST /api/v1/auth/logout/` | `token_blacklist` / `users` |
| Current User (`AuthContext` init) | `GET /api/v1/auth/me/` | `users`, `user_profiles`, `user_settings` |
| Verify Email (`EmailVerificationPage`) | `POST /api/v1/auth/verify-email/` | `users` |
| Resend Verification | `POST /api/v1/auth/resend-verification/` | `users` |
| Forgot Password (`ForgotPasswordPage`) | `POST /api/v1/auth/forgot-password/` | `users` |
| Reset Password (`ResetPasswordPage`) | `POST /api/v1/auth/reset-password/` | `users` |
| Change Password (`SettingsPage` Security) | `POST /api/v1/auth/change-password/` | `users` |
| Account Settings (`SettingsPage` Privacy/Notif/Appearance) | `GET/PATCH /api/v1/auth/settings/` | `user_settings` |

### 3.2 Profiles & Social Connections (`/api/v1/profiles/`, `/api/v1/follows/`)
| UI Flow / Action | Method & Endpoint | Primary DB Tables |
| :--- | :--- | :--- |
| View Profile (`ProfilePage`) | `GET /api/v1/profiles/{username}/` | `users`, `user_profiles`, `follows` |
| Edit Profile (`ProfilePage` Modal, `SettingsPage` Account) | `PATCH /api/v1/profiles/me/` | `users`, `user_profiles` |
| Upload Avatar / Cover | `PATCH /api/v1/profiles/me/media/` | `user_profiles` |
| Profile Posts / Reels / Saved | `GET /api/v1/profiles/{username}/posts/`, `/reels/`, `GET /api/v1/bookmarks/` | `posts`, `reels`, `post_saves`, `reel_saves` |
| Follow / Unfollow (`FollowButton`, `PostCard`, `ReelsPage`) | `POST / DELETE /api/v1/follows/{user_id}/` | `follows`, `follow_requests`, `notifications` |
| Followers / Following Lists | `GET /api/v1/follows/{user_id}/followers/`, `/following/` | `follows`, `users`, `user_profiles` |
| Follow Requests (`NotificationsPage`) | `GET /api/v1/follows/requests/`, `POST /api/v1/follows/requests/{id}/respond/` | `follow_requests`, `follows` |
| Suggested Creators (`RightSidebar`, `ExplorePage`) | `GET /api/v1/follows/suggestions/` | `users`, `user_profiles`, `follows` |
| Block / Restrict User (`MessagesPage`, `PostCard`) | `POST / DELETE /api/v1/moderation/blocks/{user_id}/` | `blocked_users` |

### 3.3 Messaging (`/api/v1/messaging/`)
| UI Flow / Action | Method & Endpoint | Primary DB Tables |
| :--- | :--- | :--- |
| Conversation List & Folder Filter (`primary`/`general`/`requests`) | `GET /api/v1/messaging/conversations/?folder=` | `conversations`, `conversation_members`, `messages` |
| Create / Open 1:1 or Group Chat | `POST /api/v1/messaging/conversations/` | `conversations`, `conversation_members` |
| Conversation Detail & Settings | `GET / PATCH /api/v1/messaging/conversations/{id}/` | `conversations`, `conversation_members` |
| Message History (Paginated) | `GET /api/v1/messaging/conversations/{id}/messages/` | `messages`, `message_attachments`, `message_reactions`, `message_deletions` |
| Send Message (Text / Image / Video / Doc / Reply) | `POST /api/v1/messaging/conversations/{id}/messages/` | `messages`, `message_attachments`, `notifications` |
| Edit / Delete Message | `PATCH / DELETE /api/v1/messaging/messages/{id}/` | `messages`, `message_deletions` |
| React to Message | `POST /api/v1/messaging/messages/{id}/reactions/` | `message_reactions` |
| Mark Read | `POST /api/v1/messaging/messages/{id}/read/` | `message_reads` |
| Search Messages | `GET /api/v1/messaging/messages/search/?q=` | `messages` |

### 3.4 Posts, Reels, Stories, Comments, Likes, Bookmarks (`/api/v1/...`)
| UI Flow / Action | Method & Endpoint | Primary DB Tables |
| :--- | :--- | :--- |
| Home Feed (`For You` / `Following`) | `GET /api/v1/posts/feed/?tab=for_you\|following` | `posts`, `post_media`, `follows`, `post_likes`, `post_saves` |
| Create / Edit / Delete Post (`CreatePostPage`, `PostCard`) | `POST /api/v1/posts/`, `PATCH / DELETE /api/v1/posts/{id}/` | `posts`, `post_media` |
| Like / Unlike Post | `POST / DELETE /api/v1/posts/{id}/like/` | `post_likes`, `notifications` |
| Bookmark / Unbookmark Post | `POST / DELETE /api/v1/posts/{id}/save/` | `post_saves` |
| Share Post | `POST /api/v1/posts/{id}/share/` | `post_shares` |
| Post Comments & Replies | `GET / POST /api/v1/posts/{id}/comments/`, `DELETE /api/v1/comments/{id}/` | `post_comments`, `notifications` |
| Reels Feed & Upload (`ReelsPage`) | `GET / POST /api/v1/reels/` | `reels`, `reel_audio` |
| Reel Like / Save / Share / View | `POST /api/v1/reels/{id}/like/`, `/save/`, `/share/`, `/view/` | `reel_likes`, `reel_saves`, `reel_shares`, `reel_views` |
| Reel Comments & Replies | `GET / POST /api/v1/reels/{id}/comments/` | `reel_comments` |
| Stories Bar & Create Story (`StoriesBar`) | `GET / POST /api/v1/stories/` | `stories` |
| Story View / React / Reply (`StoryViewer`) | `POST /api/v1/stories/{id}/view/`, `/react/`, `/reply/` | `story_views`, `story_reactions`, `story_replies` |

### 3.5 Communities, Notifications, Search, Dashboard & Moderation
| UI Flow / Action | Method & Endpoint | Primary DB Tables |
| :--- | :--- | :--- |
| Communities CRUD & Membership | `GET / POST /api/v1/communities/`, `POST /api/v1/communities/{id}/join\|leave/` | `communities`, `community_members`, `community_posts` |
| Notifications List & Mark Read (`NotificationsPage`) | `GET /api/v1/notifications/?filter=`, `POST /api/v1/notifications/mark-read/` | `notifications` |
| Search & Explore (`SearchPage`, `ExplorePage`) | `GET /api/v1/search/?q=&type=`, `GET /api/v1/search/trending-hashtags/`, `GET /api/v1/explore/` | `users`, `posts`, `reels`, `communities`, `hashtags` |
| Creator Analytics (`DashboardPage`) | `GET /api/v1/analytics/dashboard/?range=7d\|30d\|90d` | Aggregated from `posts`, `reels`, `follows`, `post_likes`, `post_comments` |
| Report Content / User (`PostCard`, etc.) | `POST /api/v1/moderation/reports/` | `reports`, `moderation_logs` |

---

## 4. Proposed MySQL Database Schema

All tables use `snake_case` via `Meta.db_table`, `created_at` / `updated_at` timestamps (`DateTimeField`), and `UUIDField(primary_key=True, default=uuid.uuid4, editable=False)` for user-generated social content and relational entities. Media files are stored in configurable object/file storage; MySQL stores only URLs/paths and metadata.

### 4.1 Accounts & Profiles (`accounts`, `profiles`)
1. **`users`** (Custom `AbstractUser` / `AbstractBaseUser` + `PermissionsMixin`)
   - `id` (UUID PK), `email` (EmailField, unique, indexed), `username` (CharField(30), unique, indexed), `password` (CharField(128)), `is_active` (BooleanField), `is_staff` (BooleanField), `is_superuser` (BooleanField), `is_email_verified` (BooleanField, default=False), `email_verified_at` (DateTimeField, null), `last_login` (DateTimeField, null), `created_at`, `updated_at`.
2. **`user_profiles`**
   - `id` (UUID PK), `user_id` (OneToOne -> `users.id`, CASCADE), `display_name` (CharField(80)), `bio` (TextField, blank), `avatar_url` (URLField/ImageField, blank), `cover_image_url` (URLField/ImageField, blank), `website` (URLField, blank), `location` (CharField(100), blank), `role_title` (CharField(60), blank, e.g., "Visual Creator"), `is_verified` (BooleanField, default=False), `is_private` (BooleanField, default=False), `is_online` (BooleanField, default=False), `last_seen_at` (DateTimeField, null), `followers_count` (PositiveIntegerField, default=0), `following_count` (PositiveIntegerField, default=0), `posts_count` (PositiveIntegerField, default=0), `created_at`, `updated_at`.
3. **`user_settings`**
   - `id` (UUID PK), `user_id` (OneToOne -> `users.id`, CASCADE), `theme_preset` (CharField(30), default='system'), `show_activity_status` (BooleanField, default=True), `allow_message_requests` (BooleanField, default=True), `allow_mentions` (CharField(20), default='everyone'), `email_notifications` (BooleanField, default=True), `push_notifications` (BooleanField, default=True), `notify_likes` (BooleanField, default=True), `notify_comments` (BooleanField, default=True), `notify_follows` (BooleanField, default=True), `notify_messages` (BooleanField, default=True), `created_at`, `updated_at`.

### 4.2 Messaging (`messaging`)
4. **`conversations`**
   - `id` (UUID PK), `type` (CharField: `direct` | `group`), `title` (CharField(100), blank), `avatar_url` (URLField, blank), `created_by_id` (FK -> `users.id`, SET_NULL, null), `last_message_at` (DateTimeField, null, indexed), `created_at`, `updated_at`.
5. **`conversation_members`**
   - `id` (UUID PK), `conversation_id` (FK -> `conversations.id`, CASCADE), `user_id` (FK -> `users.id`, CASCADE), `role` (CharField: `admin` | `member`), `folder` (CharField: `primary` | `general` | `requests`, default=`primary`), `is_muted` (BooleanField, default=False), `is_archived` (BooleanField, default=False), `joined_at` (DateTimeField), `last_read_at` (DateTimeField, null).
   - *Unique:* `(conversation_id, user_id)`.
6. **`messages`**
   - `id` (UUID PK), `conversation_id` (FK -> `conversations.id`, CASCADE, indexed), `sender_id` (FK -> `users.id`, CASCADE), `reply_to_id` (FK -> `self`, SET_NULL, null), `content` (TextField, blank), `message_type` (CharField: `text` | `media` | `voice` | `system`), `is_edited` (BooleanField, default=False), `edited_at` (DateTimeField, null), `is_deleted_for_everyone` (BooleanField, default=False), `created_at` (indexed), `updated_at`.
7. **`message_attachments`**
   - `id` (UUID PK), `message_id` (FK -> `messages.id`, CASCADE), `file_url` (CharField(500)), `file_type` (CharField: `image` | `video` | `audio` | `document`), `mime_type` (CharField(100)), `file_size` (PositiveBigIntegerField), `duration_seconds` (PositiveIntegerField, null), `created_at`.
8. **`message_reads`**
   - `id` (UUID PK), `message_id` (FK -> `messages.id`, CASCADE), `user_id` (FK -> `users.id`, CASCADE), `read_at` (DateTimeField, auto_now_add).
   - *Unique:* `(message_id, user_id)`.
9. **`message_reactions`**
   - `id` (UUID PK), `message_id` (FK -> `messages.id`, CASCADE), `user_id` (FK -> `users.id`, CASCADE), `emoji` (CharField(16)), `created_at`.
   - *Unique:* `(message_id, user_id, emoji)`.
10. **`message_deletions`** (Per-user "delete for me")
    - `id` (UUID PK), `message_id` (FK -> `messages.id`, CASCADE), `user_id` (FK -> `users.id`, CASCADE), `deleted_at` (DateTimeField).
    - *Unique:* `(message_id, user_id)`.
11. **`blocked_users`**
    - `id` (UUID PK), `blocker_id` (FK -> `users.id`, CASCADE), `blocked_id` (FK -> `users.id`, CASCADE), `reason` (CharField(255), blank), `created_at`.
    - *Unique:* `(blocker_id, blocked_id)`.

### 4.3 Reels (`reels`)
12. **`reel_audio`**
    - `id` (UUID PK), `title` (CharField(120)), `artist_name` (CharField(100)), `audio_url` (CharField(500)), `duration_seconds` (PositiveIntegerField), `usage_count` (PositiveIntegerField, default=0), `created_at`.
13. **`reels`**
    - `id` (UUID PK), `author_id` (FK -> `users.id`, CASCADE, indexed), `audio_id` (FK -> `reel_audio.id`, SET_NULL, null), `title` (CharField(150), blank), `caption` (TextField, blank), `video_url` (CharField(500)), `poster_url` (CharField(500), blank), `duration_seconds` (PositiveIntegerField), `visibility` (CharField: `public` | `followers` | `private`, default=`public`), `likes_count` (PositiveIntegerField, default=0), `comments_count` (PositiveIntegerField, default=0), `shares_count` (PositiveIntegerField, default=0), `views_count` (PositiveIntegerField, default=0), `created_at` (indexed), `updated_at`.
14. **`reel_likes`** (`id`, `reel_id`, `user_id`, `created_at`; unique `(reel_id, user_id)`).
15. **`reel_comments`** (`id`, `reel_id`, `author_id`, `parent_id` [FK self, null], `content`, `likes_count`, `created_at`, `updated_at`).
16. **`reel_views`** (`id`, `reel_id`, `user_id` [null for anon], `watch_duration_seconds`, `created_at`).
17. **`reel_saves`** (`id`, `reel_id`, `user_id`, `created_at`; unique `(reel_id, user_id)`).
18. **`reel_shares`** (`id`, `reel_id`, `user_id`, `created_at`).

### 4.4 Posts, Comments, Likes & Bookmarks (`posts`, `comments`, `likes`, `bookmarks`)
19. **`posts`**
    - `id` (UUID PK), `author_id` (FK -> `users.id`, CASCADE, indexed), `caption` (TextField, blank), `hashtags` (JSONField, default=list), `location` (CharField(120), blank), `visibility` (CharField: `public` | `followers` | `private`, default=`public`), `likes_count` (PositiveIntegerField, default=0), `comments_count` (PositiveIntegerField, default=0), `shares_count` (PositiveIntegerField, default=0), `is_archived` (BooleanField, default=False), `created_at` (indexed), `updated_at`.
20. **`post_media`**
    - `id` (UUID PK), `post_id` (FK -> `posts.id`, CASCADE), `media_type` (CharField: `image` | `video`), `file_url` (CharField(500)), `thumbnail_url` (CharField(500), blank), `alt_text` (CharField(255), blank), `aspect_ratio` (CharField: `square` | `portrait` | `landscape`, default=`square`), `duration_seconds` (PositiveIntegerField, null), `sort_order` (PositiveSmallIntegerField, default=0), `created_at`.
21. **`post_likes`** (`id`, `post_id`, `user_id`, `created_at`; unique `(post_id, user_id)`).
22. **`post_comments`** (`id`, `post_id`, `author_id`, `parent_id` [FK self, null], `content`, `likes_count`, `created_at`, `updated_at`).
23. **`post_saves`** (`id`, `post_id`, `user_id`, `created_at`; unique `(post_id, user_id)`).
24. **`post_shares`** (`id`, `post_id`, `user_id`, `created_at`).

### 4.5 Stories (`stories`)
25. **`stories`**
    - `id` (UUID PK), `author_id` (FK -> `users.id`, CASCADE, indexed), `media_type` (CharField: `image` | `video`), `media_url` (CharField(500)), `caption` (CharField(300), blank), `text_overlays` (JSONField, default=list), `expires_at` (DateTimeField, indexed), `is_archived` (BooleanField, default=False), `views_count` (PositiveIntegerField, default=0), `created_at` (indexed).
26. **`story_views`** (`id`, `story_id`, `viewer_id`, `viewed_at`; unique `(story_id, viewer_id)`).
27. **`story_reactions`** (`id`, `story_id`, `user_id`, `emoji`, `created_at`; unique `(story_id, user_id)`).
28. **`story_replies`** (`id`, `story_id`, `sender_id`, `content`, `created_at`).

### 4.6 Social Connections (`follows`)
29. **`follows`**
    - `id` (UUID PK), `follower_id` (FK -> `users.id`, CASCADE, indexed), `following_id` (FK -> `users.id`, CASCADE, indexed), `created_at`.
    - *Unique:* `(follower_id, following_id)`.
30. **`follow_requests`**
    - `id` (UUID PK), `requester_id` (FK -> `users.id`, CASCADE), `target_id` (FK -> `users.id`, CASCADE), `status` (CharField: `pending` | `accepted` | `rejected`, default=`pending`), `created_at`, `updated_at`.
    - *Unique:* `(requester_id, target_id)`.

### 4.7 Communities (`communities`)
31. **`communities`**
    - `id` (UUID PK), `name` (CharField(100), unique), `slug` (SlugField, unique), `description` (TextField, blank), `avatar_url` (CharField(500), blank), `cover_url` (CharField(500), blank), `is_private` (BooleanField, default=False), `creator_id` (FK -> `users.id`, SET_NULL, null), `members_count` (PositiveIntegerField, default=1), `created_at`, `updated_at`.
32. **`community_members`**
    - `id` (UUID PK), `community_id` (FK -> `communities.id`, CASCADE), `user_id` (FK -> `users.id`, CASCADE), `role` (CharField: `admin` | `moderator` | `member`, default=`member`), `joined_at`.
    - *Unique:* `(community_id, user_id)`.
33. **`community_posts`**
    - `id` (UUID PK), `community_id` (FK -> `communities.id`, CASCADE), `post_id` (FK -> `posts.id`, CASCADE), `is_pinned` (BooleanField, default=False), `created_at`.
    - *Unique:* `(community_id, post_id)`.

### 4.8 Notifications, Search & Moderation (`notifications`, `search`, `moderation`)
34. **`notifications`**
    - `id` (UUID PK), `recipient_id` (FK -> `users.id`, CASCADE, indexed), `actor_id` (FK -> `users.id`, CASCADE), `notification_type` (CharField: `like` | `comment` | `follow` | `follow_request` | `mention` | `message` | `community_invite` | `system`), `text` (CharField(255)), `target_type` (CharField(40), blank), `target_id` (UUIDField, null), `target_path` (CharField(255), blank), `is_read` (BooleanField, default=False, indexed), `created_at` (indexed).
35. **`hashtags`**
    - `id` (UUID PK), `tag` (CharField(64), unique, indexed), `posts_count` (PositiveIntegerField, default=0), `growth_score` (FloatField, default=0.0), `updated_at`.
36. **`reports`**
    - `id` (UUID PK), `reporter_id` (FK -> `users.id`, CASCADE), `target_type` (CharField: `user` | `post` | `reel` | `comment` | `message`), `target_id` (UUIDField), `reason` (CharField(100)), `details` (TextField, blank), `status` (CharField: `pending` | `reviewed` | `resolved` | `dismissed`, default=`pending`), `created_at`, `updated_at`.
37. **`audit_logs`**
    - `id` (UUID PK), `actor_id` (FK -> `users.id`, SET_NULL, null), `action` (CharField(100), indexed), `target_type` (CharField(50)), `target_id` (CharField(64), blank), `ip_address` (GenericIPAddressField, null), `metadata` (JSONField, default=dict), `created_at` (indexed).

---

## 5. Backend Folder Structure

```text
backend/
├── config/
│   ├── __init__.py
│   ├── settings.py          # Env-driven MySQL, DRF, JWT, CORS, Logging, Media, OpenAPI
│   ├── urls.py              # /admin/, /api/v1/, /api/docs/
│   ├── asgi.py              # Future Channels + Redis WebSocket routing
│   └── wsgi.py
├── apps/
│   ├── core/                # BaseModel (UUID, timestamps), standardized API responses, exception handler, pagination, storage abstraction
│   ├── accounts/            # Custom User, JWT auth, email verification, password reset, user_settings
│   ├── profiles/            # UserProfile, avatar/cover upload, public profile view
│   ├── messaging/           # Conversations, members, messages, attachments, reactions, reads
│   ├── reels/               # Reels, audio tracks, likes, comments, views, saves, shares
│   ├── posts/               # Posts, post_media, feed, shares
│   ├── stories/             # Stories, 24h expiry, views, reactions, replies
│   ├── comments/            # Shared comment/reply helpers & endpoints
│   ├── likes/               # Shared like helpers
│   ├── bookmarks/           # Saved posts & reels endpoints
│   ├── follows/             # Follow/unfollow, follow requests, suggestions
│   ├── communities/         # Communities, roles, community posts
│   ├── notifications/       # Notification dispatch & read state
│   ├── search/              # Unified search, explore, trending hashtags
│   └── moderation/          # Reports, user blocks, audit logs, admin actions
├── media/
├── static/
├── requirements.txt
├── .env
├── .env.example
└── manage.py
```

Each app follows the standard internal layout:
`__init__.py`, `admin.py`, `apps.py`, `models.py`, `serializers.py`, `views.py`, `urls.py`, `permissions.py`, `services.py`, `selectors.py`, `filters.py`, `tests/` (`test_models.py`, `test_api.py`, `test_permissions.py`), and `migrations/`.

---

## 6. Identified Bugs, Security Risks & Architectural Gaps

### 6.1 Backend Risks
1. **Migration Lock-in:** `db.sqlite3` already has `auth` and `admin` migrations applied without a custom `AUTH_USER_MODEL`. Must reset/drop SQLite and initialize fresh migrations against MySQL once `AUTH_USER_MODEL = 'accounts.User'` is configured in Phase 0/1.
2. **Permissive DRF Defaults:** Currently `DEFAULT_PERMISSION_CLASSES = ['rest_framework.permissions.AllowAny']`. Must be locked down to `IsAuthenticated` by default, explicitly allowing `AllowAny` only on auth/public endpoints.
3. **Insecure Settings:** `DEBUG` defaults to `True` and `SECRET_KEY` has a hardcoded fallback. Must enforce env validation and fail-safe defaults.
4. **IDOR & Ownership:** All profile edits, post/reel/comment deletions, message access, and saved-item views must enforce object-level permissions and derive the acting user strictly from `request.user`.
5. **File Upload Validation:** Must validate MIME type + magic bytes (not just file extension) and enforce per-type size limits before writing to storage.

### 6.2 Frontend Bugs & Integration Gaps (To Fix During Phase Integration)
1. **Logout Reload Bug (`AuthContext.tsx`):** `storage.get(STORAGE_KEYS.AUTH_USER, CURRENT_USER)` falls back to `CURRENT_USER` when `vc_auth_user` is removed, logging the user back in on refresh.
2. **Missing Route Guards (`router.tsx`):** Protected routes (`/create`, `/messages`, `/settings`, `/dashboard`, `/profile`) are accessible without authentication.
3. **Unhandled Auth Errors (`LoginPage.tsx`, `RegisterPage.tsx`):** `try ... finally` blocks lack `catch` handlers.
4. **Non-Persisted Mutations:** `useFeed` (`addComment`, `deletePost`), `storyService`, `MessagesPage`, and `ReelsPage` lose mutations on refresh.
5. **Broken Deep Links & Hardcoded Badges:** `ProfilePage` Message button ignores target user; unknown `:username` falls back to `CURRENT_USER`; `Sidebar`/`Topbar`/`RightSidebar` unread badges are hardcoded; `StoryViewer` swipe direction is inverted.

---

## 7. Phase-Wise Development Plan

| Phase | Scope | Exit Gate |
| :--- | :--- | :--- |
| **Phase 0: Foundation** | MySQL config, `.env`, `apps/core/`, DRF `/api/v1/` versioning, centralized exception handler, pagination, logging, CORS, media storage abstraction, Swagger/OpenAPI (`drf-spectacular`), `docs/` baseline. | Server boots on MySQL, `/api/v1/health/` & `/api/docs/` return 200. |
| **Phase 1: Accounts & Auth** | Custom `User`, `UserSettings`, JWT login/refresh/logout, register, email verification, forgot/reset/change password, `/me/`. Frontend auth integration. | Auth test suite passes; Login/Register/Logout/Settings wired. |
| **Phase 2: User Profiles** | `UserProfile`, avatar/cover upload, public profile, profile edit, counts. Frontend `ProfilePage` & `SettingsPage` Account tab integration. | Ownership & privacy tests pass; ProfilePage wired. |
| **Phase 3: Messaging** | Conversations (1:1 & group), members, folders, messages, attachments, reactions, read receipts, search, blocking, Channels/Redis prep. Frontend `MessagesPage` integration. | All messaging security, membership, pagination, and attachment tests pass. |
| **Phase 4: Reels** | Reels upload, `ReelAudio`, likes, comments/replies, views, saves, shares, feed. Frontend `ReelsPage` integration. | Reel upload validation & interaction tests pass. |
| **Phase 5: Posts** | Posts, multi-media upload, feed (`for_you`/`following`), likes, comments/replies, saves, shares. Frontend `HomePage` & `CreatePostPage` integration. | Post CRUD, visibility & interaction tests pass. |
| **Phase 6: Stories** | Image/video stories, 24h expiry, views, reactions, replies, scheduled expiry cleanup. Frontend `StoriesBar` & `StoryViewer` integration. | Expiry & story interaction tests pass. |
| **Phase 7: Social Connections** | Follow/unfollow, followers/following lists, private profile follow requests, suggestions. Frontend `FollowButton` & `NotificationsPage` requests wired. | Follow/request permission tests pass. |
| **Phase 8: Communities** | Community CRUD, roles, membership, community posts & moderation. | Community role & permission tests pass. |
| **Phase 9: Notifications** | Notification model & service triggers, filters, mark-read. Frontend `NotificationsPage` & `Sidebar` badges wired. | Notification delivery & read-state tests pass. |
| **Phase 10: Search & Discovery** | Unified search (users, posts, reels, communities, hashtags), Explore feed. Frontend `SearchPage` & `ExplorePage` wired. | Search filter & pagination tests pass. |
| **Phase 11: Moderation & Security** | Reports, blocks, restricted accounts, admin moderation actions, audit logging, creator dashboard analytics endpoint. | Moderation, audit log & security tests pass. |
