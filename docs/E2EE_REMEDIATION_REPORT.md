# Vibe Circle: Phase 14.2 E2EE Remediation Report

**Date:** 2026-12-15  

---

## 1. Issues Discovered & Fixed

1. **Fail-Closed Enforcement (`MessagesPage.tsx`):**
   - **Before:** Direct chats could silently fall back to plaintext if `peerKey` was missing or `hasDeviceKey` was false.
   - **After:** Direct messages fail closed when browser Web Crypto + IndexedDB are active: sending is blocked with an explicit error if the sender's device key is locked or the recipient has not initialized E2EE keys.
   - **Status Honesty:** Group chats display `Group chat (not E2EE)`, locked direct chats display `Locked on this device`, and legacy unencrypted messages in direct chats are labeled `Unencrypted legacy message`.

2. **HKDF-SHA-256 + AAD Cryptographic Upgrade (`e2ee.ts`):**
   - **Before:** Raw `ECDH` `deriveKey` directly into `AES-GCM` with no conversation/directional separation or AAD, and `generateKey` only requested `['deriveKey']`.
   - **After:** `generateKey` requests `['deriveKey', 'deriveBits']`. New `v2:` messages derive keys via `ECDH P-256 -> deriveBits(256) -> HKDF-SHA-256` (`salt=conversationId`, `info=VIBE-CIRCLE-E2EE-V2|<senderId>|<recipientId>`) and pass `additionalData` (`<conversationId>|<senderId>`) to `AES-GCM`. Legacy `v1` messages (without `v2:` prefix) remain readable via `deriveLegacySharedAesKey`.

3. **Password Change & Recovery (`SettingsPage.tsx`, `e2ee.ts`):**
   - **Before:** `rewrapE2EEKeyWithNewPassword` errors were caught and ignored.
   - **After:** Rewrapping failures surface an explicit error toast and abort the `"updated"` success state.

4. **Encrypted Message Editing (`serializers.py`, `services.py`, `views.py`):**
   - **Before:** `edit_message` did not accept `encryption_iv`.
   - **After:** Editing an encrypted message requires a fresh, valid 12-byte base64 `encryption_iv` that has not been used in the conversation, and preserves `is_encrypted=True`.

---

## 2. Attachment & Group Messaging Audit

- **Attachments (Unsupported for E2EE):** Uploaded files (`MessageAttachment`) are sent via `FormData` and stored unencrypted on media storage. They are **not** claimed to be E2EE.
  - *Recommended Design:* Generate a random per-attachment 256-bit `AES-GCM` key + 12-byte IV in the browser, encrypt the `File` bytes into a `Blob` before upload, and send the wrapped file key + IV inside the E2EE message JSON payload.
- **Group Messaging (Unsupported for E2EE):** Group chats (`type='group'`) send plaintext over TLS (`is_encrypted=False`) and are explicitly labeled `not E2EE` in the UI.
  - *Recommended Design:* Per-group Sender Keys or pairwise key-envelope distribution where each member's copy of a random group AES key is wrapped via `ECDH + HKDF` and rotated whenever a member is removed.

---

## 3. Tests Executed & Results

- `frontend/src/features/messages/__tests__/e2ee.test.ts`: **3/3 passed** (AES-GCM roundtrip + wrong key/tag/IV rejection, symmetric safety numbers, HKDF-SHA-256 + AAD binding).
- `backend/apps/messaging/tests/test_e2ee_security.py`: **6/6 passed** (unauthenticated rejection, JWK/salt/IV validation, silent key-replacement block, IV uniqueness, preview redaction, encrypted edit validation, removed-member 403).

---

## 4. Remaining Limitations & Blockers

- **Group E2EE** and **Client-Side Attachment Encryption** are not yet implemented.
- **Forgot-Password Reset** without the old password cannot unwrap prior `UserEncryptionKey` backups unless a user-held recovery key is added.
