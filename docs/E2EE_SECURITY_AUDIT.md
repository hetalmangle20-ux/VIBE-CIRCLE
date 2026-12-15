# Vibe Circle: End-to-End Encryption (E2EE) Security Audit

**Audit Date:** 2026-12-15  
**Scope:** Browser Web Crypto E2EE (`frontend/src/features/messages/utils/e2ee.ts`), `AuthContext`, `MessagesPage`, `SettingsPage`, `Topbar`, and Django Messaging Key/Message APIs (`backend/apps/messaging/`).  
**Status:** Remediated & Verified (see remaining limitations below).

---

## 1. Cryptographic Algorithms & Parameters Verified

| Layer | Algorithm / Format | Parameters | Source |
| :--- | :--- | :--- | :--- |
| Asymmetric Key Agreement | `ECDH` (`P-256`) | Browser-generated via `crypto.subtle.generateKey`, exported as JWK | `e2ee.ts` |
| Shared Key Derivation | `ECDH` -> `AES-GCM` | 256-bit key derived from `(myPrivateKey, peerPublicKey)` | `e2ee.ts` |
| Message Encryption | `AES-GCM` (AEAD) | 256-bit key, fresh random 12-byte (96-bit) IV per message, 128-bit auth tag | `e2ee.ts`, `services.py` |
| Password Key-Wrapping | `PBKDF2` + `AES-GCM` | `SHA-256`, 100,000 iterations, random 16-byte salt, random 12-byte IV | `e2ee.ts` |
| Device Key Storage | IndexedDB (`vc_e2ee_db`) | Stores `{ userId, publicKeyJwk, privateKeyJwk }` per user on trusted device | `e2ee.ts` |
| Safety Number | `SHA-256` | Canonical sorted `(x, y)` JWK coordinates, first 12 bytes formatted in 4-hex groups | `e2ee.ts` |

---

## 2. Vulnerability & Risk Table

| ID | Finding | Severity | Status | Confirmed vs. Theoretical | Remediation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| E2EE-01 | `PUT /api/v1/messaging/keys/me/` silently overwrote existing `public_key` without confirmation or validation | **High** | **Fixed** | Confirmed | Added JWK (`EC P-256`) validation, rejected private key parameter `d`, validated base64/IV/salt lengths, and required `confirm_key_reset=true` to replace an existing `public_key` (`views.py`, `serializers.py`). |
| E2EE-02 | `send_message` accepted `is_encrypted=True` with missing, malformed, or duplicate `encryption_iv` | **High** | **Fixed** | Confirmed | Enforced 12-byte base64 `encryption_iv`, >=16-byte base64 ciphertext, and per-conversation `encryption_iv` uniqueness (`services.py`). |
| E2EE-03 | Password change in Settings did not re-wrap `encrypted_private_key` for new-device logins | **Medium** | **Fixed** | Confirmed | Added `rewrapE2EEKeyWithNewPassword` in `e2ee.ts` and wired it into `SettingsPage.tsx` after `/auth/change-password/`. |
| E2EE-04 | `ReplyPreviewSerializer` omitted `is_encrypted` / `encryption_iv`, and server search queried ciphertext | **Medium** | **Fixed** | Confirmed | Added `is_encrypted` & `encryption_iv` to `ReplyPreviewSerializer`; excluded `is_encrypted=True` from `search_user_messages` (`selectors.py`). |
| E2EE-05 | `delete_message(..., scope='everyone')` left `is_encrypted` and `encryption_iv` set | **Low** | **Fixed** | Confirmed | Cleared `is_encrypted=False` and `encryption_iv=''` alongside `content=''` (`services.py`). |
| E2EE-06 | No safety-number verification or manual device-key lock action | **Medium** | **Fixed** | Confirmed | Added `computeSafetyNumber` display and **Lock Device** (`clearLocalDeviceKey`) button in `MessagesPage.tsx`. |
| E2EE-07 | Account switch / logout left in-memory `decryptedMap` or local IndexedDB key if shared device | **Medium** | **Mitigated** | Confirmed | `MessagesPage.tsx` clears `decryptedMap`, `messages`, `activeId`, and `peerKeysRef` on `user?.id` change; added **Lock Device** button for shared browsers. |
| E2EE-08 | IndexedDB stores unwrapped `privateKeyJwk` for same-device OTP convenience (XSS exposure risk) | **Medium** | **Accepted / Documented** | Theoretical (requires XSS) | Documented in `E2EE_THREAT_MODEL.md`; mitigated via CSP/React escaping and manual **Lock Device** wipe. |
| E2EE-09 | Group chats and file attachments are not E2EE in Phase 14 | **Low** | **Documented Limitation** | Confirmed | Only 1:1 direct text messages use E2EE; group key distribution and encrypted media are deferred. |

---

## 3. Files Modified & Added

### Backend
- `backend/apps/messaging/models.py` (`UserEncryptionKey`, `Message.is_encrypted`, `Message.encryption_iv`)
- `backend/apps/messaging/migrations/0003_message_encryption_iv_message_is_encrypted_and_more.py`
- `backend/apps/messaging/serializers.py` (JWK/IV/salt validation, `confirm_key_reset`, `ReplyPreviewSerializer`)
- `backend/apps/messaging/services.py` (IV/ciphertext validation, duplicate IV prevention, encrypted preview redaction, delete cleanup)
- `backend/apps/messaging/selectors.py` (exclude `is_encrypted=True` from server search)
- `backend/apps/messaging/views.py` (`OwnEncryptionKeyView`, `UserPublicKeyView`)
- `backend/apps/messaging/urls.py` (`keys/me/`, `keys/<user_id>/`)
- `backend/apps/messaging/tests/test_e2ee_security.py` (new security test suite)

### Frontend
- `frontend/src/features/messages/utils/e2ee.ts` (ECDH P-256, AES-GCM 256, PBKDF2 wrapping, IndexedDB, re-wrap, safety number)
- `frontend/src/features/messages/services/messagingService.ts` (`is_encrypted`, `encryption_iv`)
- `frontend/src/features/messages/pages/MessagesPage.tsx` (encrypt/decrypt, new-device password unlock, safety number, Lock Device, account-switch cleanup)
- `frontend/src/features/settings/pages/SettingsPage.tsx` (`rewrapE2EEKeyWithNewPassword` on password change)
- `frontend/src/context/AuthContext.tsx` (`syncE2EEKeysWithPassword` on password login)
- `frontend/src/features/messages/__tests__/e2ee.test.ts` (new crypto test suite)

---

## 4. Tests Executed & Results

- `.\venv\Scripts\python.exe manage.py test apps.messaging`: **16 tests passed (OK)** (10 existing + 6 new `E2EESecurityTests`).
- `npm run lint` (`oxlint`): **0 errors** (36 pre-existing warnings).
- `npm run build` (`tsc -b && vite build`): **Passed**.
- `npm test` (`vitest run`): **3 test files, 17 tests passed** (including `e2ee.test.ts`).
- Full backend test suite (`.\venv\Scripts\python.exe manage.py test`): **105 tests ran — 104 passed**, 1 pre-existing failure in `api.tests.HealthCheckTests.test_health_check_returns_ok` (`401 != 200` on `/api/health/`, unrelated to messaging/E2EE).

---

## 5. Remaining Limitations & Production Readiness

1. **Direct (1:1) Text Only:** Group conversations and multipart file attachments are not yet E2EE.
2. **Forgot-Password Reset:** Resetting a forgotten password without the old password cannot decrypt prior password-wrapped backups unless an explicit recovery key is added.
3. **Browser XSS Boundary:** Because unwrapped `privateKeyJwk` is persisted in IndexedDB for same-device OTP convenience, production deployments must enforce strict Content-Security-Policy (CSP) headers and HTTPS.
4. **Manual Browser Verification Needed:** Multi-tab/multi-browser IndexedDB persistence and real-time 2-user message decryption should be spot-checked manually in Chrome DevTools.

**Production Readiness Assessment:** **Ready for 1:1 E2EE text messaging** with the documented limitations above; group E2EE and encrypted media attachments should be scheduled before marketing full-platform E2EE for groups/files.
