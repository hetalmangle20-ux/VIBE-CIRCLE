# Database Schema (Implemented Tables)

Database Engine: MySQL / MariaDB (`utf8mb4`, `STRICT_TRANS_TABLES`) via Django ORM.

## Phase 1 — `apps.accounts`

### 1. `accounts_user` (`apps.accounts.models.User`)
| Column | Type | Constraints / Indexes | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `char(32)` / UUID | Primary Key | Inherited from `BaseModel` |
| `password` | `varchar(128)` | Not Null | Django PBKDF2/Argon2 hash |
| `last_login` | `datetime(6)` | Nullable | Updated on login/refresh |
| `is_superuser` | `bool` | Not Null, default `False` | From `PermissionsMixin` |
| `email` | `varchar(255)` | Unique, Indexed | `USERNAME_FIELD`, normalized lowercase |
| `username` | `varchar(30)` | Unique, Indexed | Regex `^[a-zA-Z0-9._]{3,24}$`, lowercase |
| `display_name` | `varchar(80)` | Not Null | Display name |
| `bio` | `longtext` | Default `''` | Basic bio |
| `avatar_url` | `varchar(500)` | Default `''` | Avatar URL |
| `is_email_verified` | `bool` | Indexed, default `False` | Email verification status |
| `email_verified_at` | `datetime(6)` | Nullable | Verification timestamp |
| `is_active` | `bool` | Indexed, default `True` | Account activation status |
| `deactivated_at` | `datetime(6)` | Nullable | Deactivation timestamp |
| `is_staff` | `bool` | Default `False` | Admin staff flag |
| `created_at` | `datetime(6)` | Indexed, auto_now_add | From `BaseModel` |
| `updated_at` | `datetime(6)` | auto_now | From `BaseModel` |

Composite Indexes: `idx_user_email_active (email, is_active)`, `idx_user_username_active (username, is_active)`.

### 2. `accounts_email_verification` (`apps.accounts.models.EmailVerificationToken`)
| Column | Type | Constraints / Indexes | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `char(32)` / UUID | Primary Key | From `BaseModel` |
| `user_id` | UUID FK -> `accounts_user.id` | `ON DELETE CASCADE`, Indexed | Owning user |
| `token_hash` | `varchar(64)` | Unique, Indexed | SHA-256 hex digest of raw token |
| `expires_at` | `datetime(6)` | Indexed | Expiry timestamp (24h) |
| `is_used` | `bool` | Indexed, default `False` | Single-use guard |
| `used_at` | `datetime(6)` | Nullable | Consumption timestamp |
| `created_at`, `updated_at` | `datetime(6)` | Timestamps | From `BaseModel` |

Composite Index: `idx_email_verif_user_used (user_id, is_used)`.

### 3. `accounts_password_reset` (`apps.accounts.models.PasswordResetToken`)
| Column | Type | Constraints / Indexes | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `char(32)` / UUID | Primary Key | From `BaseModel` |
| `user_id` | UUID FK -> `accounts_user.id` | `ON DELETE CASCADE`, Indexed | Owning user |
| `token_hash` | `varchar(64)` | Unique, Indexed | SHA-256 hex digest of raw token |
| `expires_at` | `datetime(6)` | Indexed | Expiry timestamp (30m) |
| `is_used` | `bool` | Indexed, default `False` | Single-use guard |
| `used_at` | `datetime(6)` | Nullable | Consumption timestamp |
| `created_at`, `updated_at` | `datetime(6)` | Timestamps | From `BaseModel` |

Composite Index: `idx_pwd_reset_user_used (user_id, is_used)`.

## Phase 2 — `apps.profiles`

### 4. `profiles_user_profile` (`apps.profiles.models.UserProfile`)
| Column | Type | Constraints / Indexes | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `char(32)` / UUID | Primary Key | From `BaseModel` |
| `user_id` | UUID FK -> `accounts_user.id` | Unique (`OneToOne`), `ON DELETE CASCADE` | Linked 1:1 to `accounts.User` |
| `cover_image_url` | `varchar(500)` | Default `''` | Stored media path or URL |
| `website` | `varchar(300)` | Default `''` | External website URL |
| `location` | `varchar(100)` | Default `''` | User location |
| `role_title` | `varchar(60)` | Default `''` | Creator role label (e.g. `Visual Creator`) |
| `is_verified` | `bool` | Indexed, default `False` | Verified badge flag |
| `is_private` | `bool` | Indexed, default `False` | Private profile visibility toggle |
| `is_online` | `bool` | Default `False` | Online status |
| `show_activity_status` | `bool` | Default `True` | Privacy toggle for online status |
| `followers_count` | `int unsigned` | Default `0` | Cached followers count |
| `following_count` | `int unsigned` | Default `0` | Cached following count |
| `posts_count` | `int unsigned` | Default `0` | Cached posts count |
| `created_at`, `updated_at` | `datetime(6)` | Timestamps | From `BaseModel` |

Composite Index: `idx_profile_priv_verif (is_private, is_verified)`.

## Phase 3 — `apps.messaging`

### 5. `messaging_conversation` (`apps.messaging.models.Conversation`)
- `id` (UUID PK), `type` (`direct`|`group`, indexed), `direct_key` (`varchar(80)`, unique, nullable), `title`, `avatar_url`, `created_by_id` (FK -> `accounts_user.id`, `SET_NULL`), `last_message_at` (indexed), `last_message_preview`, `created_at`, `updated_at`.

### 6. `messaging_conversation_member` (`apps.messaging.models.ConversationMember`)
- `id` (UUID PK), `conversation_id` (FK -> `messaging_conversation.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `role` (`admin`|`member`), `folder` (`primary`|`general`|`requests`, indexed), `is_muted`, `is_archived` (indexed), `last_read_at`, `created_at`, `updated_at`.
- Unique: `uq_conv_member_conv_user (conversation_id, user_id)`.
- Index: `idx_conv_member_inbox (user_id, is_archived, folder)`.

### 7. `messaging_message` (`apps.messaging.models.Message`)
- `id` (UUID PK), `conversation_id` (FK -> `messaging_conversation.id`, `CASCADE`), `sender_id` (FK -> `accounts_user.id`, `CASCADE`), `reply_to_id` (FK -> `self`, `SET_NULL`, nullable), `content`, `message_type` (`text`|`media`|`voice`|`system`), `client_msg_id` (indexed), `is_edited`, `edited_at`, `is_deleted_for_everyone`, `deleted_at`, `created_at`, `updated_at`.
- Index: `idx_msg_conv_created (conversation_id, created_at)`.

### 8. `messaging_message_attachment` (`apps.messaging.models.MessageAttachment`)
- `id` (UUID PK), `message_id` (FK -> `messaging_message.id`, `CASCADE`), `file_url`, `file_type` (`image`|`video`|`audio`|`document`), `original_name`, `mime_type`, `file_size`, `duration_seconds`, `created_at`, `updated_at`.

### 9. `messaging_message_read` (`apps.messaging.models.MessageRead`)
- `id` (UUID PK), `message_id` (FK -> `messaging_message.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `read_at`, `created_at`, `updated_at`.
- Unique: `uq_msg_read_msg_user (message_id, user_id)`.

### 10. `messaging_message_reaction` (`apps.messaging.models.MessageReaction`)
- `id` (UUID PK), `message_id` (FK -> `messaging_message.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `emoji`, `created_at`, `updated_at`.
- Unique: `uq_msg_react_msg_user_emoji (message_id, user_id, emoji)`.

### 11. `messaging_message_deletion` (`apps.messaging.models.MessageDeletion`)
- `id` (UUID PK), `message_id` (FK -> `messaging_message.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `deleted_at`, `created_at`, `updated_at`.
- Unique: `uq_msg_del_msg_user (message_id, user_id)`.

## Phase 4 — `apps.reels`

### 12. `reels_hashtag` (`apps.reels.models.ReelHashtag`)
- `id` (UUID PK), `name` (`varchar(64)`, unique, indexed), `reels_count`, `created_at`, `updated_at`.

### 13. `reels_reel` (`apps.reels.models.Reel`)
- `id` (UUID PK), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `title`, `caption`, `audio_track`, `video_file`, `thumbnail`, `duration`, `aspect_ratio`, `visibility` (`public`|`followers`|`private`, indexed), `processing_status` (`ready`|`processing`|`failed`, indexed), `allow_comments`, `is_deleted` (indexed), `likes_count`, `comments_count`, `views_count`, `shares_count`, `saves_count`, `published_at` (indexed), `created_at`, `updated_at`.
- M2M: `hashtags` -> `reels_hashtag`.
- Indexes: `idx_reel_feed_query (visibility, processing_status, is_deleted, published_at)`, `idx_reel_user_list (user_id, is_deleted, created_at)`.

### 14. `reels_reel_like` (`apps.reels.models.ReelLike`)
- `id` (UUID PK), `reel_id` (FK -> `reels_reel.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `created_at`, `updated_at`.
- Unique: `uq_reel_like_reel_user (reel_id, user_id)`.

### 15. `reels_reel_comment` (`apps.reels.models.ReelComment`)
- `id` (UUID PK), `reel_id` (FK -> `reels_reel.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `parent_comment_id` (FK -> `self`, `CASCADE`, nullable), `content`, `likes_count`, `is_deleted` (indexed), `created_at`, `updated_at`.
- Index: `idx_reel_comment_tree (reel_id, parent_comment_id, is_deleted)`.

### 16. `reels_reel_view` (`apps.reels.models.ReelView`)
- `id` (UUID PK), `reel_id` (FK -> `reels_reel.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `SET_NULL`, nullable), `viewer_key` (indexed), `watch_duration`, `created_at`, `updated_at`.
- Index: `idx_reel_view_dedup (reel_id, viewer_key, created_at)`.

### 17. `reels_reel_save` (`apps.reels.models.ReelSave`)
- `id` (UUID PK), `reel_id` (FK -> `reels_reel.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `created_at`, `updated_at`.
- Unique: `uq_reel_save_reel_user (reel_id, user_id)`.

### 18. `reels_reel_share` (`apps.reels.models.ReelShare`)
- `id` (UUID PK), `reel_id` (FK -> `reels_reel.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `SET_NULL`, nullable), `created_at`, `updated_at`.

## Phase 5 — `apps.posts`

### 19. `posts_hashtag` (`apps.posts.models.PostHashtag`)
- `id` (UUID PK), `name` (`varchar(64)`, unique, indexed), `posts_count`, `created_at`, `updated_at`.

### 20. `posts_post` (`apps.posts.models.Post`)
- `id` (UUID PK), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `content`, `location`, `visibility` (`public`|`followers`|`private`, indexed), `post_type` (`text`|`image`|`video`|`mixed`, indexed), `allow_comments`, `is_edited`, `is_deleted` (indexed), `likes_count`, `comments_count`, `shares_count`, `saves_count`, `published_at` (indexed), `created_at`, `updated_at`.
- M2M: `hashtags` -> `posts_hashtag`.
- Indexes: `idx_post_feed_query (visibility, is_deleted, published_at)`, `idx_post_user_list (user_id, is_deleted, created_at)`.

### 21. `posts_post_media` (`apps.posts.models.PostMedia`)
- `id` (UUID PK), `post_id` (FK -> `posts_post.id`, `CASCADE`), `media_type` (`image`|`video`), `file`, `thumbnail`, `alt_text`, `aspect_ratio`, `position`, `width`, `height`, `file_size`, `created_at`, `updated_at`.
- Index: `idx_post_media_order (post_id, position)`.

### 22. `posts_post_like` (`apps.posts.models.PostLike`)
- `id` (UUID PK), `post_id` (FK -> `posts_post.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `created_at`, `updated_at`.
- Unique: `uq_post_like_post_user (post_id, user_id)`.

### 23. `posts_post_comment` (`apps.posts.models.PostComment`)
- `id` (UUID PK), `post_id` (FK -> `posts_post.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `parent_comment_id` (FK -> `self`, `CASCADE`, nullable), `content`, `likes_count`, `is_edited`, `is_deleted` (indexed), `created_at`, `updated_at`.
- Index: `idx_post_comment_tree (post_id, parent_comment_id, is_deleted)`.

### 24. `posts_post_save` (`apps.posts.models.PostSave`)
- `id` (UUID PK), `post_id` (FK -> `posts_post.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `created_at`, `updated_at`.
- Unique: `uq_post_save_post_user (post_id, user_id)`.

### 25. `posts_post_share` (`apps.posts.models.PostShare`)
- `id` (UUID PK), `post_id` (FK -> `posts_post.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `SET_NULL`, nullable), `created_at`, `updated_at`.

### 26. `posts_post_mention` (`apps.posts.models.PostMention`)
- `id` (UUID PK), `post_id` (FK -> `posts_post.id`, `CASCADE`), `mentioned_user_id` (FK -> `accounts_user.id`, `CASCADE`), `created_at`, `updated_at`.
- Unique: `uq_post_mention_user (post_id, mentioned_user_id)`.

## Phase 6 — `apps.stories`

### 27. `stories_story` (`apps.stories.models.Story`)
- `id` (UUID PK), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `media_type` (`image`|`video`), `media_file`, `thumbnail`, `caption`, `visibility` (`public`|`followers`|`private`, indexed), `allow_replies`, `expires_at` (indexed), `is_deleted` (indexed), `views_count`, `created_at`, `updated_at`.
- Indexes: `idx_story_active_feed (is_deleted, expires_at, visibility)`, `idx_story_user_active (user_id, is_deleted, expires_at)`.

### 28. `stories_story_view` (`apps.stories.models.StoryView`)
- `id` (UUID PK), `story_id` (FK -> `stories_story.id`, `CASCADE`), `viewer_id` (FK -> `accounts_user.id`, `CASCADE`), `viewed_at`, `created_at`, `updated_at`.
- Unique: `uq_story_view_story_viewer (story_id, viewer_id)`.

### 29. `stories_story_reaction` (`apps.stories.models.StoryReaction`)
- `id` (UUID PK), `story_id` (FK -> `stories_story.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `emoji`, `created_at`, `updated_at`.
- Unique: `uq_story_react_story_user (story_id, user_id)`.

### 30. `stories_story_reply` (`apps.stories.models.StoryReply`)
- `id` (UUID PK), `story_id` (FK -> `stories_story.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `content`, `created_at`, `updated_at`.

### 31. `stories_story_highlight` (`apps.stories.models.StoryHighlight`)
- `id` (UUID PK), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `title`, `cover_image`, `created_at`, `updated_at`.

### 32. `stories_story_highlight_item` (`apps.stories.models.StoryHighlightItem`)
- `id` (UUID PK), `highlight_id` (FK -> `stories_story_highlight.id`, `CASCADE`), `story_id` (FK -> `stories_story.id`, `CASCADE`), `position`, `created_at`, `updated_at`.
- Unique: `uq_story_hl_item_hl_story (highlight_id, story_id)`.

## Phase 7 — `apps.social`

### 33. `social_follow` (`apps.social.models.Follow`)
- `id` (UUID PK), `follower_id` (FK -> `accounts_user.id`, `CASCADE`), `following_id` (FK -> `accounts_user.id`, `CASCADE`), `created_at`, `updated_at`.
- Unique: `uq_social_follow_pair (follower_id, following_id)`.
- Indexes: `idx_follow_follower (follower_id, created_at)`, `idx_follow_following (following_id, created_at)`.

### 34. `social_follow_request` (`apps.social.models.FollowRequest`)
- `id` (UUID PK), `requester_id` (FK -> `accounts_user.id`, `CASCADE`), `requested_user_id` (FK -> `accounts_user.id`, `CASCADE`), `status` (`pending`|`accepted`|`rejected`|`cancelled`, indexed), `created_at`, `updated_at`.
- Unique: `uq_social_follow_req_pair (requester_id, requested_user_id)`.
- Indexes: `idx_follow_req_incoming (requested_user_id, status)`, `idx_follow_req_outgoing (requester_id, status)`.

### 35. `social_user_block` (`apps.social.models.UserBlock`)
- `id` (UUID PK), `blocker_id` (FK -> `accounts_user.id`, `CASCADE`), `blocked_id` (FK -> `accounts_user.id`, `CASCADE`), `created_at`, `updated_at`.
- Unique: `uq_social_block_pair (blocker_id, blocked_id)`.
- Indexes: `idx_block_blocker (blocker_id)`, `idx_block_blocked (blocked_id)`.

## Phase 8 — `apps.communities` (+ `posts.Post.community`)

### 36. `communities_community` (`apps.communities.models.Community`)
- `id` (UUID PK), `owner_id` (FK -> `accounts_user.id`, `CASCADE`), `name` (unique), `slug` (unique, indexed), `description`, `avatar`, `cover_image`, `privacy` (`public`|`private`, indexed), `category` (indexed), `rules` (`JSONField`), `member_count`, `posts_count`, `is_active` (indexed), `created_at`, `updated_at`.

### 37. `communities_community_member` (`apps.communities.models.CommunityMember`)
- `id` (UUID PK), `community_id` (FK -> `communities_community.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `role` (`owner`|`admin`|`moderator`|`member`), `status` (`active`|`banned`, indexed), `joined_at`, `created_at`, `updated_at`.
- Unique: `uq_comm_member_pair (community_id, user_id)`.

### 38. `communities_community_join_request` (`apps.communities.models.CommunityJoinRequest`)
- `id` (UUID PK), `community_id` (FK -> `communities_community.id`, `CASCADE`), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `status` (`pending`|`approved`|`rejected`, indexed), `reviewed_by_id` (FK -> `accounts_user.id`, `SET_NULL`, nullable), `reviewed_at`, `created_at`, `updated_at`.
- Unique: `uq_comm_join_req_pair (community_id, user_id)`.

### `posts_post` Update (`posts.0002_post_community`)
- Added nullable `community_id` (FK -> `communities_community.id`, `SET_NULL`).

## Phase 9 — `apps.notifications`

### 39. `notifications_notification` (`apps.notifications.models.Notification`)
- `id` (UUID PK), `recipient_id` (FK -> `accounts_user.id`, `CASCADE`), `actor_id` (FK -> `accounts_user.id`, `SET_NULL`, nullable), `notification_type` (indexed), `category` (indexed), `target_type`, `target_id`, `text`, `preview`, `target_path`, `is_read` (indexed), `read_at`, `created_at`, `updated_at`.
- Indexes: `idx_notif_recip_created (recipient_id, created_at)`, `idx_notif_recip_read (recipient_id, is_read)`, `idx_notif_target (target_type, target_id)`.

### 40. `notifications_notification_preference` (`apps.notifications.models.NotificationPreference`)
- `id` (UUID PK), `user_id` (OneToOne -> `accounts_user.id`, `CASCADE`), `likes`, `comments`, `mentions`, `follows`, `messages`, `communities`, `email_digest`, `created_at`, `updated_at`.

## Phase 10 — `apps.search`

### 41. `search_recent_search` (`apps.search.models.RecentSearch`)
- `id` (UUID PK), `user_id` (FK -> `accounts_user.id`, `CASCADE`), `query` (`varchar(120)`), `normalized_query` (`varchar(120)`, indexed), `created_at`, `updated_at`.
- Unique: `uq_search_recent_user_query (user_id, normalized_query)`.
- Index: `idx_search_recent_user_upd (user_id, updated_at)`.

## Phase 11 — `apps.moderation`

### 42. `moderation_report` (`apps.moderation.models.Report`)
- `id` (UUID PK), `reporter_id` (FK -> `accounts_user.id`, `CASCADE`), `reported_user_id` (FK -> `accounts_user.id`, `SET_NULL`, nullable), `target_type` (indexed), `target_id` (UUID, indexed), `reason` (indexed), `description`, `status` (indexed), `assigned_moderator_id` (FK -> `accounts_user.id`, `SET_NULL`, nullable), `moderator_notes`, `resolution_details`, `resolved_at`, `created_at`, `updated_at`.
- Indexes: `idx_mod_report_status (status, created_at)`, `idx_mod_report_target (target_type, target_id)`, `idx_mod_report_reporter (reporter_id, created_at)`, `idx_mod_report_mod (assigned_moderator_id, status)`.

### 43. `moderation_action` (`apps.moderation.models.ModerationAction`)
- `id` (UUID PK), `target_user_id` (FK -> `accounts_user.id`, `CASCADE`), `moderator_id` (FK -> `accounts_user.id`, `SET_NULL`, nullable), `related_report_id` (FK -> `moderation_report.id`, `SET_NULL`, nullable), `target_type`, `target_id`, `action_type` (indexed), `reason`, `starts_at`, `expires_at` (indexed), `is_active` (indexed), `created_at`, `updated_at`.
- Indexes: `idx_mod_action_user (target_user_id, is_active, expires_at)`, `idx_mod_action_type (action_type, created_at)`.

### 44. `moderation_user_state` (`apps.moderation.models.UserModerationState`)
- `id` (UUID PK), `user_id` (OneToOne -> `accounts_user.id`, `CASCADE`), `status` (`active`|`restricted`|`suspended`|`banned`, indexed), `restricted_until` (indexed), `can_post`, `can_comment`, `can_message`, `reason`, `created_at`, `updated_at`.
