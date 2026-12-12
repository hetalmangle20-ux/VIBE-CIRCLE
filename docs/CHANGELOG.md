# Changelog

## [Phase 0] - 2026-12-11
### Added
- `docs/BACKEND_IMPLEMENTATION_PLAN.md`: Complete frontend & backend audit, UI-to-API mapping, 37-table MySQL schema, and phase roadmap.
- `docs/DEVELOPMENT_SETUP.md`, `docs/MEDIA_STORAGE.md`, `docs/PHASE_PROGRESS.md`, `docs/CHANGELOG.md`.
- `backend/apps/core/`:
  - `models.py`: `UUIDModel`, `TimeStampedModel`, `BaseModel`.
  - `responses.py`: `success_response`, `error_response`.
  - `exceptions.py`: `custom_exception_handler` for standardized error envelopes.
  - `pagination.py`: `StandardResultsSetPagination`.
  - `storage.py`: `get_media_storage`, `build_media_upload_path`, and content-based file validators (`validate_image_file`, `validate_video_file`, `validate_document_file`).
  - `views.py` & `urls.py`: `GET /api/v1/health/` endpoint.
  - `tests/test_api.py`: Unit tests for health check, OpenAPI/Swagger, and media validation.
- `backend/config/`:
  - Env-driven MySQL configuration (`PyMySQL`) isolated for future PostgreSQL migration.
  - DRF defaults (`IsAuthenticated`, `StandardResultsSetPagination`, `custom_exception_handler`, throttling, filtering).
  - OpenAPI/Swagger documentation via `drf-spectacular` (`/api/schema/`, `/api/docs/`, `/api/redoc/`).
  - Structured logging, CORS credentials, and `MEDIA_URL`/`MEDIA_ROOT` configuration.

## [Phase 1] - 2026-12-11
### Added
- `backend/apps/accounts/`: Custom `User` (`accounts_user`), `EmailVerificationToken` (`accounts_email_verification`), `PasswordResetToken` (`accounts_password_reset`), `UserManager`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, and initial migration `0001_initial`.
- JWT authentication (`djangorestframework-simplejwt`) with refresh token rotation and `token_blacklist`.
- Endpoints under `/api/v1/auth/`: `register`, `login`, `logout`, `token/refresh`, `me`, `verify-email`, `resend-verification`, `forgot-password`, `reset-password`, `change-password`, `deactivate`, `reactivate`.
- `docs/ACCOUNTS_API.md` and `docs/DATABASE_SCHEMA.md`.
- Full test suite in `apps/accounts/tests/` (`test_models.py`, `test_api.py`, `test_permissions.py`) verified against MySQL (`vibe_circle` / `test_vibe_circle`).

## [Phase 2] - 2026-12-11
### Added
- `backend/apps/profiles/`: `UserProfile` (`profiles_user_profile`), auto-create signal on `User` creation, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, and initial migration `0001_initial`.
- Endpoints under `/api/v1/profiles/`: `GET/PATCH /me/`, `GET /{username}/`, `POST/DELETE /me/avatar/`, `POST/DELETE /me/cover/`.
- `docs/PROFILES_API.md` and `docs/PROFILE_FRONTEND_MAPPING.md`; updated `docs/DATABASE_SCHEMA.md`.
- Full test suite in `apps/profiles/tests/` (`test_models.py`, `test_api.py`, `test_permissions.py`) verified against MySQL.

## [Phase 3] - 2026-12-11
### Added
- `backend/apps/messaging/`: `Conversation`, `ConversationMember`, `Message`, `MessageAttachment`, `MessageRead`, `MessageReaction`, `MessageDeletion`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, and initial migration `0001_initial`.
- `backend/apps/core/storage.py`: Added `validate_audio_file` for voice/audio attachments.
- Endpoints under `/api/v1/messaging/`: conversations CRUD, group member management, paginated messages, multipart attachments, read receipts, unread counts, reactions, message search.
- `docs/MESSAGING_API.md`, `docs/MESSAGING_FRONTEND_MAPPING.md`, `docs/MESSAGING_ARCHITECTURE.md`; updated `docs/DATABASE_SCHEMA.md`, `docs/DEVELOPMENT_SETUP.md`.
- Full test suite in `apps/messaging/tests/` verified against MySQL.

## [Phase 4] - 2026-12-11
### Added
- `backend/apps/reels/`: `Reel`, `ReelHashtag`, `ReelLike`, `ReelComment`, `ReelView`, `ReelSave`, `ReelShare`, `ReelFeedCursorPagination`, `ReelFilter`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, and `0001_initial`.
- Endpoints under `/api/v1/reels/`: `feed/`, `POST /`, `{id}/`, `{id}/like/`, `{id}/save/`, `{id}/share/`, `{id}/view/`, `{id}/comments/`, `comments/{id}/`, `saved/`, `user/{username}/`.
- `docs/REELS_API.md`, `docs/REELS_FRONTEND_MAPPING.md`, `docs/REELS_ARCHITECTURE.md`; updated `docs/DATABASE_SCHEMA.md`, `docs/DEVELOPMENT_SETUP.md`.
- Full test suite in `apps/reels/tests/` verified against MySQL.

## [Phase 5] - 2026-12-11
### Added
- `backend/apps/posts/`: `Post`, `PostMedia`, `PostHashtag`, `PostLike`, `PostComment`, `PostSave`, `PostShare`, `PostMention`, `PostFeedCursorPagination`, `PostFilter`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, and `0001_initial`.
- Endpoints under `/api/v1/posts/`: `feed/`, `POST /`, `{id}/`, `user/{username}/`, `saved/`, `{id}/like/`, `{id}/save/`, `{id}/share/`, `{id}/comments/`, `comments/{id}/`.
- `docs/POSTS_API.md`, `docs/POSTS_FRONTEND_MAPPING.md`, `docs/POSTS_ARCHITECTURE.md`; updated `docs/DATABASE_SCHEMA.md`, `docs/DEVELOPMENT_SETUP.md`.
- Full test suite in `apps/posts/tests/` verified against MySQL.

## [Phase 6] - 2026-12-11
### Added
- `backend/apps/stories/`: `Story`, `StoryView`, `StoryReaction`, `StoryReply`, `StoryHighlight`, `StoryHighlightItem`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, management command `cleanup_expired_stories`, and `0001_initial`.
- Endpoints under `/api/v1/stories/`: `feed/`, `POST /`, `{id}/`, `user/{username}/`, `{id}/view/`, `{id}/viewers/`, `{id}/reactions/`, `{id}/replies/`, `highlights/`.
- `docs/STORIES_API.md`, `docs/STORIES_FRONTEND_MAPPING.md`, `docs/STORIES_ARCHITECTURE.md`; updated `docs/DATABASE_SCHEMA.md`, `docs/DEVELOPMENT_SETUP.md`.
- Full test suite in `apps/stories/tests/` verified against MySQL.

## [Phase 7] - 2026-12-11
### Added
- `backend/apps/social/`: `Follow`, `FollowRequest`, `UserBlock`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, management command `reconcile_social_counts`, and `0001_initial`.
- Endpoints under `/api/v1/social/`: `users/{id}/follow/`, `status/`, `followers/`, `following/`, `block/`, `follow-requests/`, `accept/`, `reject/`, `blocked/`, `suggestions/`.
- Cross-module integrations in `profiles`, `messaging`, `posts`, `reels`, and `stories` for bidirectional blocks, approved-follower private visibility, and `following` feeds.
- `docs/SOCIAL_CONNECTIONS_API.md`, `docs/SOCIAL_CONNECTIONS_FRONTEND_MAPPING.md`, `docs/SOCIAL_CONNECTIONS_ARCHITECTURE.md`; updated `docs/DATABASE_SCHEMA.md`, `docs/DEVELOPMENT_SETUP.md`.

## [Phase 8] - 2026-12-11
### Added
- `backend/apps/communities/`: `Community`, `CommunityMember`, `CommunityJoinRequest`, `CommunityFilter`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, and `0001_initial`.
- `backend/apps/posts/`: Added nullable `community` FK (`0002_post_community`) and private-community visibility filtering.
- Endpoints under `/api/v1/communities/`: CRUD, media upload, join/leave, members, remove/ban/role, join requests approve/reject, community posts.
- `docs/COMMUNITIES_API.md`, `docs/COMMUNITIES_FRONTEND_MAPPING.md`, `docs/COMMUNITIES_ARCHITECTURE.md`; updated `docs/DATABASE_SCHEMA.md`, `docs/DEVELOPMENT_SETUP.md`.

## [Phase 9] - 2026-12-11
### Added
- `backend/apps/notifications/`: `Notification`, `NotificationPreference`, `NotificationFilter`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, and `0001_initial`.
- Integrated `notify_safe` triggers across `social`, `posts`, `reels`, `stories`, `messaging`, and `communities`.
- Endpoints under `/api/v1/notifications/`: list/filter, `unread-count/`, `{id}/read/`, `read-all/`, `DELETE {id}/`, `preferences/`.
- `docs/NOTIFICATIONS_API.md`, `docs/NOTIFICATIONS_FRONTEND_MAPPING.md`, `docs/NOTIFICATIONS_ARCHITECTURE.md`; updated `docs/DATABASE_SCHEMA.md`, `docs/DEVELOPMENT_SETUP.md`.

## [Phase 10] - 2026-12-11
### Added
- `backend/apps/search/`: `RecentSearch`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, and `0001_initial`.
- Endpoints under `/api/v1/search/`: global search, `users/`, `posts/`, `reels/`, `communities/`, `hashtags/`, `suggestions/`, `discovery/`, `recent/`.
- `docs/SEARCH_API.md`, `docs/SEARCH_FRONTEND_MAPPING.md`, `docs/SEARCH_ARCHITECTURE.md`; updated `docs/DATABASE_SCHEMA.md`, `docs/DEVELOPMENT_SETUP.md`.

## [Phase 11] - 2026-12-11
### Added
- `backend/apps/moderation/`: `Report`, `ModerationAction`, `UserModerationState`, `EnforcedJWTAuthentication`, `enforcement.py`, `ReportFilter`, `services.py`, `selectors.py`, `serializers.py`, `permissions.py`, `views.py`, `urls.py`, `admin.py`, and `0001_initial`.
- Integrated `EnforcedJWTAuthentication`, service-level restriction checks (`posts`, `reels`, `stories`, `messaging`, `accounts`), and `ScopedRateThrottle` on sensitive endpoints.
- Endpoints under `/api/v1/moderation/`: user reporting (`reports/`, `reports/my/`), moderator queue (`queue/`, `reports/{id}/`, `assign/`, `resolve/`, `dismiss/`, `escalate/`), actions & audit history (`actions/`, `users/{id}/history/`), SuperAdmin role management (`users/{id}/role/`).
- `docs/MODERATION_API.md`, `docs/MODERATION_FRONTEND_MAPPING.md`, `docs/MODERATION_ARCHITECTURE.md`, `docs/MODERATION_SECURITY_AUDIT.md`; updated `docs/DATABASE_SCHEMA.md`, `docs/DEVELOPMENT_SETUP.md`.

## [Phase 12] - 2026-12-11
### Added
- **Frontend API Client & Auth Role Sync:** `frontend/src/services/api/apiClient.ts` (JWT Bearer auth, single-flight refresh, standardized error parsing, cache clear events), `AuthContext` `/auth/me/` hydration for `isModerator` and `isSuperAdmin`.
- **User Reporting & Safety UI:** `ReportDialog`, `ReportStatusBadge`, `MyReportsSection`, `MyReportsPage` (`/settings/reports`), `AccountSafetyBanner`, integrated into `PostCard`, `CommentItem`, `ProfilePage`, `ReelsPage`, and `SettingsPage` (`Safety & Reports` tab).
- **Admin Moderation Dashboard (`/admin/moderation`):** `RoleGuard`, `ModerationDashboardPage`, `ModerationFilters`, `ModerationQueueTable`, `ReportDetailsPanel`, `ModerationActionDialog`, `ModerationHistoryTimeline`, `ModeratorManagementPanel`, and role-gated `Sidebar` navigation.
- **Minimal Backend Additions:** Exposed `is_staff`/`is_superuser` on `UserSummarySerializer`; added `GET /api/v1/moderation/stats/`, `GET /api/v1/moderation/status/me/`, `GET /api/v1/moderation/moderators/`, and `assigned_moderator` filter on `ReportFilter`.
- **Frontend Testing & Docs:** Configured Vitest + React Testing Library (`frontend/vitest.config.ts`, `moderation.test.tsx` with 8 passing tests); created `docs/MODERATION_UI_IMPLEMENTATION.md` and updated `docs/MODERATION_FRONTEND_MAPPING.md`, `docs/MODERATION_API.md`, `docs/PHASE_PROGRESS.md`, `docs/DEVELOPMENT_SETUP.md`.

## [Phase 12.1] - 2026-12-11
### Added
- **Multipart Upload Support:** Updated `frontend/src/services/api/apiClient.ts` to support `FormData` uploads without overriding `Content-Type`.
- **Domain Services & Full Page Integration:**
  - `feedService.ts` + `useFeed.ts` + `HomePage.tsx` + `PostCard.tsx` + `CreatePostPage.tsx` (cursor feed, For You/Following, create/edit/delete, likes, bookmarks, comments, shares, multipart media).
  - `storyService.ts` + `StoriesBar.tsx` + `StoryViewer.tsx` (active stories feed, upload, view tracking, reactions, replies, delete, `ReportDialog` for `story`).
  - `profileService.ts` + `socialService` + `ProfilePage.tsx` + `FollowButton.tsx` (own/public/private profiles, avatar/cover upload, followers/following, follow requests, block/unblock).
  - `reelService.ts` + `ReelsPage.tsx` (cursor feed, view tracking, likes, bookmarks, shares, comments, reel upload & delete).
  - `messagingService.ts` + `MessagesPage.tsx` (conversations, folders, 1:1 creation, REST 10s polling, text + multipart attachments, reactions, delete-for-self, `ReportDialog` for `message`).
  - `communityService.ts` + `CommunitiesPage.tsx` + `CommunityDetailPage.tsx` (`/communities`, `/communities/:slug`, create, join/leave, requests, member moderation, community posts, `ReportDialog` for `community`).
  - `notificationService.ts` + `NotificationsPage.tsx` + `Sidebar.tsx` (live unread counts, filters, mark read/all read, delete, preferences).
  - `searchService.ts` + `SearchPage.tsx` + `ExplorePage.tsx` (global search, discovery feed, trending hashtags, recent searches).
  - `SettingsPage.tsx` (Account, Privacy, Blocked Users, Notification Preferences, Change Password).
- **Tests & Docs:** Added `frontend/src/features/__tests__/integration.test.tsx` (15/15 total Vitest tests passing) and `docs/FRONTEND_API_INTEGRATION_AUDIT.md`.

## [Phase 13] - 2026-12-12
### Added
- **Production Django & Security:** Added `CONN_HEALTH_CHECKS`, SMTP production mailer defaults, `CSRF_TRUSTED_ORIGINS`, `SECURE_SSL_REDIRECT`, `SECURE_HSTS_SECONDS`, secure session/CSRF cookies, upload size caps, and `EnforcedJWTAuthenticationScheme` for OpenAPI.
- **Container & Reverse Proxy:** Added `gunicorn==23.0.0`, `backend/Dockerfile`, `backend/.dockerignore`, `frontend/Dockerfile`, `frontend/nginx.conf`, `frontend/.dockerignore`, `docker-compose.yml`, and `frontend/.env.example`; updated `backend/.env.example` and `.gitignore`.
- **Operations Docs:** Created `docs/PRODUCTION_READINESS_AUDIT.md`, `docs/PRODUCTION_ARCHITECTURE.md`, `docs/DATABASE_PRODUCTION_GUIDE.md`, `docs/BACKUP_AND_RECOVERY.md`, `docs/MEDIA_PRODUCTION_GUIDE.md`, `docs/EMAIL_CONFIGURATION.md`, `docs/MONITORING_AND_LOGGING.md`, and `docs/PRODUCTION_DEPLOYMENT.md`.
