# Messaging & Real-Time Architecture

## 1. REST Architecture (`backend/apps/messaging/`)
- **Deduplication:** 1:1 conversations use a deterministic `direct_key` (`"<min_uuid>:<max_uuid>"`) with a unique database constraint so concurrent requests cannot create duplicate 1:1 chats.
- **Query Optimization:** Conversation and message selectors use `select_related` and `prefetch_related` to prevent N+1 queries.
- **Deletion Semantics:**
  - `scope=me` inserts a `messaging_message_deletion` record (hidden only for that user).
  - `scope=everyone` (sender-only) sets `is_deleted_for_everyone=True`, clears `content`, and removes managed attachment files.
- **Concurrency Safety:** `mark_conversation_read` and `mark_message_read` use `select_for_update()` inside `@transaction.atomic` with `ignore_conflicts=True` on bulk `MessageRead` inserts.

## 2. Real-Time WebSocket Architecture (Django Channels + Redis)

### Current Environment Assessment
- `redis-server` is **not** currently installed/running in the local Windows environment, and `frontend/src/features/messages/pages/MessagesPage.tsx` does not yet implement a WebSocket client.
- Per project policy, in-memory channel layers are **not** used in place of Redis for production claims. The REST API is fully implemented and verified against MySQL; real-time WebSocket transport is designed below for activation once Redis is provisioned.

### Planned Real-Time Stack
- **Packages:** `channels`, `channels-redis`, `daphne` (or `uvicorn`).
- **ASGI Entrypoint (`config/asgi.py`):** `ProtocolTypeRouter` routing `http` to `get_asgi_application()` and `websocket` to `JWTAuthMiddleware(URLRouter(websocket_urlpatterns))`.
- **Channel Layer (`CHANNEL_LAYERS`):**
  ```python
  CHANNEL_LAYERS = {
      'default': {
          'BACKEND': 'channels_redis.core.RedisChannelLayer',
          'CONFIG': {'hosts': [os.getenv('REDIS_URL', 'redis://127.0.0.1:6379/0')]},
      }
  }
  ```
- **WebSocket Route:** `ws/messaging/conversations/<uuid:conversation_id>/`
- **Authorization:** Validate JWT token during handshake, verify `ConversationMember` membership in `connect()`, and re-verify membership on incoming events.
- **Events:**
  - `message.new` (broadcast on REST `send_message` or WS `send_message`)
  - `message.edited` / `message.deleted`
  - `message.reaction`
  - `typing.start` / `typing.stop`
  - `read.receipt`
  - `presence.update`
