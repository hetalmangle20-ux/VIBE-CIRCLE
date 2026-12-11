# Moderation & Enforcement Architecture

## 1. Role Hierarchy (Reusing `accounts.User`)
- **SuperAdmin (`is_superuser=True`):** Full access, including granting/revoking moderator roles (`is_staff`) and moderating any non-SuperAdmin account.
- **Moderator (`is_staff=True`):** Accesses moderation queue, assigns/reviews/resolves/dismisses/escalates reports, and issues actions against regular users. Cannot review own reports or moderate staff/SuperAdmins.
- **Regular User:** Can submit reports and view their own submitted reports (never seeing `moderator_notes`, queue, or audit history).

## 2. Account Enforcement & Already-Issued JWTs
- `EnforcedJWTAuthentication` (`apps.moderation.authentication`) wraps `JWTAuthentication` and calls `assert_user_not_suspended_or_banned(user)` on **every** authenticated request.
- Suspended (`user_suspended`) and permanently banned (`user_banned`) users are immediately rejected with `401 Unauthorized`, even if they present an unexpired JWT access token.
- Temporary restrictions (`user_restricted`) enforce `can_post`, `can_comment`, and `can_message` across `posts`, `reels`, `stories`, and `messaging` services, and auto-expire once `restricted_until <= now()`.

## 3. Content Moderation & Media Retention
- Content moderation (`content_hidden`, `content_removed`, `content_restored`) toggles `is_deleted` (or `Community.is_active`) without physically deleting evidence or `ModerationAction` audit records.
- Reinstatement (`account_reinstated`) restores `UserModerationState` to `active` while preserving all historical `ModerationAction` rows.
