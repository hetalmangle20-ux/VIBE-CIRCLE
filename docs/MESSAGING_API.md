# Messaging API (`/api/v1/messaging/`)

All endpoints require `Authorization: Bearer <access_token>` and return the standard `{ success, message, data/errors }` envelope.

| Endpoint | Method | Auth / Permission | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/messaging/conversations/` | `GET` | `IsAuthenticated` | List user's conversations ordered by `last_message_at`. Query params: `folder=primary|general|requests`, `archived=true|false`, `search=<query>`, `page`, `page_size`. |
| `/api/v1/messaging/conversations/` | `POST` | `IsAuthenticated` | Create 1:1 (`type=direct`, deduplicated via `direct_key`) or group (`type=group`) conversation. |
| `/api/v1/messaging/conversations/{id}/` | `GET` | `IsConversationMember` | Retrieve conversation details, members, and unread count. |
| `/api/v1/messaging/conversations/{id}/` | `PATCH` | `IsConversationMember` (`IsConversationAdmin` for group `title`/`avatar_url`) | Update `folder`, `is_muted`, `is_archived`, or group `title`/`avatar_url`. |
| `/api/v1/messaging/conversations/{id}/members/` | `POST` | `IsConversationAdmin` | Add `user_ids[]` to a group conversation. |
| `/api/v1/messaging/conversations/{id}/members/{user_id}/` | `DELETE` | `IsConversationAdmin` or self | Remove participant from group or leave group. |
| `/api/v1/messaging/conversations/{id}/messages/` | `GET` | `IsConversationMember` | Paginated message history (newest first, excluding per-user deleted messages). |
| `/api/v1/messaging/conversations/{id}/messages/` | `POST` | `IsConversationMember` | Send text and/or `attachments[]` (multipart or JSON), with optional `reply_to` and `client_msg_id`. |
| `/api/v1/messaging/conversations/{id}/read/` | `POST` | `IsConversationMember` | Mark all unread messages in conversation as read and advance `last_read_at`. |
| `/api/v1/messaging/messages/{id}/` | `PATCH` | `IsMessageSender` | Edit own non-deleted text message (`is_edited=True`). |
| `/api/v1/messaging/messages/{id}/` | `DELETE` | `IsConversationMember` (`IsMessageSender` for `scope=everyone`) | Delete message (`?scope=me` hides for current user; `?scope=everyone` clears content & attachments for all). |
| `/api/v1/messaging/messages/{id}/reactions/` | `POST` | `IsConversationMember` | Toggle emoji reaction (`emoji`). |
| `/api/v1/messaging/messages/{id}/read/` | `POST` | `IsConversationMember` | Record read receipt for specific message. |
| `/api/v1/messaging/messages/search/?q=` | `GET` | `IsAuthenticated` | Search non-deleted messages across user's conversations. |
| `/api/v1/messaging/unread-count/` | `GET` | `IsAuthenticated` | Total unread messages across non-archived conversations. |
