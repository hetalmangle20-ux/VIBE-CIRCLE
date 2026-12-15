# Vibe Circle: E2EE Security Status

**Date:** 2026-12-16  

---

## 1. Status by Feature

| Feature | Status | Notes |
| :--- | :--- | :--- |
| **1:1 Direct Text Messages (`v2:`)** | **Implemented & Tested** | `ECDH P-256` -> `deriveBits(256)` -> `HKDF-SHA-256` (salt=`conversationId`, info=`VIBE-CIRCLE-E2EE-V2\|sender\|recipient`) -> `AES-GCM 256` with `AAD` (`conversationId\|senderId`) and fresh 12-byte random IV. |
| **Legacy Direct Text Messages (`v1`)** | **Implemented & Tested** | Backward-compatible decryption via `deriveLegacySharedAesKey`. |
| **Fail-Closed Sending** | **Implemented & Tested** | Direct messages never silently fall back to plaintext if Web Crypto/IndexedDB is missing, keys are initializing/locked, or recipient public key is missing. |
| **Encrypted Edits** | **Implemented & Tested** | `edit_message` requires a fresh, unique 12-byte `encryption_iv` and preserves `is_encrypted=True`. |
| **Safety Number Verification** | **Implemented & Tested** | Symmetric `SHA-256` fingerprint of sorted `(x, y)` coordinates displayed in chat header. |
| **Attachments** | **Not Implemented (Warning Shown)** | Uploaded via HTTPS multipart `FormData`; UI displays explicit non-E2EE warning. |
| **Group Chats** | **Not Implemented (Labeled)** | Explicitly labeled `Group chat not end-to-end encrypted` in UI. |
| **Forgot-Password Recovery** | **Partially Implemented** | Password change re-wraps keys seamlessly; forgot-password reset without old password cannot unwrap prior backups. |
