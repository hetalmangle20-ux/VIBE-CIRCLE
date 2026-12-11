# Messaging Frontend-to-Backend Mapping

## 1. Frontend Component Audit (`frontend/src/features/messages/`)

| UI Component / Element | File | Current State | Backend Endpoint / Feature | Models & Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Conversations List** | `MessagesPage.tsx` | Reads `MOCK_CONVERSATIONS`, filters by `folder` (`primary`/`general`/`requests`) & `search` | `GET /api/v1/messaging/conversations/?folder=&search=` | `Conversation`, `ConversationMember`; `IsAuthenticated` + `IsConversationMember` |
| **New Message Button (`SquarePen`)** | `MessagesPage.tsx` | Selects `conversations[0]` | `POST /api/v1/messaging/conversations/` | `Conversation`, `ConversationMember`; `IsAuthenticated` (prevents duplicate 1:1 chats) |
| **Folder Tabs (`primary`, `general`, `requests`)** | `MessagesPage.tsx` | Client-side slice of mock array | `GET /api/v1/messaging/conversations/?folder=` & `PATCH /api/v1/messaging/conversations/{id}/` (`folder`) | `ConversationMember.folder` |
| **Unread Dot & Sidebar Badge** | `MessagesPage.tsx`, `Sidebar.tsx`, `RightSidebar.tsx` | Hardcoded `unreadMessages = 2` & client state | `GET /api/v1/messaging/unread-count/` & `unread_count` per conversation | `ConversationMember.last_read_at`, `Message`, `MessageRead` |
| **Online Status Indicator** | `MessagesPage.tsx` (`Avatar status`) | Mock `participant.isOnline` | `UserProfile.is_online` & `UserProfile.show_activity_status` | `IsConversationMember` |
| **Chat Thread & History** | `MessagesPage.tsx` | In-memory `messages[]` array | `GET /api/v1/messaging/conversations/{id}/messages/` (paginated) | `Message`, `MessageAttachment`, `MessageReaction`, `MessageDeletion` |
| **Send Text Message (`form` / `Send`)** | `MessagesPage.tsx` | Appends to local `useState` | `POST /api/v1/messaging/conversations/{id}/messages/` | `Message`; `IsConversationMember` (sender always `request.user`) |
| **Photo / Voice Attachment Buttons (`Image`, `Mic`)** | `MessagesPage.tsx` | Demo toasts | `POST /api/v1/messaging/conversations/{id}/messages/` (multipart with `attachments`) or `POST /api/v1/messaging/conversations/{id}/attachments/` | `MessageAttachment`; content-validated via `apps.core.storage` |
| **Select Conversation (Mark Read)** | `MessagesPage.tsx` | Resets `unreadCount: 0` locally | `POST /api/v1/messaging/conversations/{id}/read/` & `POST /api/v1/messaging/messages/{id}/read/` | `MessageRead`, `ConversationMember.last_read_at` |
| **Mobile Layout (`mobileChatOpen`, `ArrowLeft`)** | `MessagesPage.tsx` | Toggles left/right pane on `< md` | Same conversation & message endpoints | `IsConversationMember` |

## 2. Backend Capabilities Beyond Current UI (Proposed Enhancements)

The following backend features are implemented to support full social messaging and future UI integration:
- **Group Conversations:** `type='group'`, `title`, `avatar_url`, add/remove members (`POST / DELETE /api/v1/messaging/conversations/{id}/members/`), admin/member roles.
- **Conversation Archiving & Muting:** `is_archived`, `is_muted`, `folder` via `PATCH /api/v1/messaging/conversations/{id}/`.
- **Replies, Editing & Deletion:** `reply_to` message reference, `PATCH /api/v1/messaging/messages/{id}/` (edit own text), `DELETE /api/v1/messaging/messages/{id}/?scope=me|everyone`.
- **Message Reactions:** `POST / DELETE /api/v1/messaging/messages/{id}/reactions/`.
- **Document Attachments:** PDF/TXT attachments alongside image/video/audio.
- **Message Search:** `GET /api/v1/messaging/messages/search/?q=` across conversations the user belongs to.
- **Real-Time WebSocket Architecture (Django Channels):** Planned/documented in `docs/MESSAGING_ARCHITECTURE.md` for live messages, typing indicators, read receipts, and presence.
