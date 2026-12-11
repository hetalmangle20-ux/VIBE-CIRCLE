# Social Connections Architecture & Cross-Module Rules

## 1. Counter Synchronization & Reconciliation
- `Follow` creation/deletion and `UserBlock` severing update `UserProfile.followers_count` and `UserProfile.following_count` atomically using `F()` expressions inside `@transaction.atomic`.
- Run `python manage.py reconcile_social_counts` at any time to verify and repair counters from `social_follow`.

## 2. Cross-Module Permission Integrations
- **Profiles (`apps/profiles/views.py`):**
  - Bidirectional blocks hide profiles (`404 Not Found`).
  - Approved followers (`is_following`) receive full `PublicProfileSerializer` visibility on private accounts (`is_private=True`).
- **Messaging (`apps/messaging/services.py`):**
  - Blocked users cannot initiate 1:1 conversations or send messages in existing 1:1 conversations (`403 Forbidden`).
- **Posts (`apps/posts/selectors.py`):**
  - `GET /api/v1/posts/feed/?tab=following` now filters to posts by followed users + self.
  - Excludes blocked users from feed & detail, and grants approved followers access to `followers`-visibility and private-profile posts.
- **Reels (`apps/reels/selectors.py`, `views.py`):**
  - Excludes blocked users, grants approved followers access to `followers`-visibility and private-profile reels, and supports `?tab=following`.
- **Stories (`apps/stories/selectors.py`):**
  - Excludes blocked users and grants approved followers access to `followers`-visibility and private-profile stories.
