# Notifications & Real-Time Architecture

## 1. Centralized Dispatch (`apps.notifications.services`)
- **Non-Blocking Delivery:** All modules call `notify_safe(...)` after their primary database write. Any unexpected exception in notification dispatch is logged without rolling back the primary action.
- **Guards:**
  - Never notifies the acting user (`actor == recipient`).
  - Suppresses notifications if a bidirectional block exists (`is_blocked_between`).
  - Respects `NotificationPreference` per category (`likes`, `comments`, `mentions`, `follows`, `messages`, `communities`).
  - Respects muted conversations (`ConversationMember.is_muted=True`) for message notifications.
  - Deduplicates repeated like/follow/reaction events within a 60-minute window.

## 2. Event Triggers Across Modules
- **Social:** `follow`, `follow_request`, `follow_request_accepted`.
- **Posts:** `post_like`, `post_comment`, `post_comment_reply`, `post_mention`.
- **Reels:** `reel_like`, `reel_comment`.
- **Stories:** `story_reaction`, `story_reply`.
- **Messaging:** `message` (for non-muted recipients).
- **Communities:** `community_join_request` (to owner/admins), `community_membership_approved` (to requester).

## 3. Real-Time Delivery (Future Channels + Redis Integration)
- Notification real-time delivery will share the same Django Channels + Redis infrastructure documented in `docs/MESSAGING_ARCHITECTURE.md`.
- Planned WebSocket group per authenticated user: `notifications_user_<user_id>`, pushing `notification.new` and `notification.unread_count` events only after JWT handshake verification.
- Since `redis-server` is not running locally, REST polling/endpoints are active and verified; real-time WebSocket delivery is documented for activation once Redis is provisioned.
