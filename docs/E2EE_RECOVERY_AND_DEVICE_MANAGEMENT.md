# Vibe Circle: E2EE Recovery & Device Management

## 1. Lifecycle Matrix

| Scenario | Behavior | User Prompt Required? | Historical Messages Accessible? |
| :--- | :--- | :--- | :--- |
| **First-time password login** | Generates `ECDH P-256` keypair, wraps private key with password (`PBKDF2`), uploads to `/messaging/keys/me/`, caches keypair in IndexedDB. | No | Yes (for all new messages) |
| **Subsequent login on same device** | Finds keypair in IndexedDB (`vc_e2ee_db`) keyed by `userId`. | No | Yes |
| **Email OTP login on existing device** | Reuses cached keypair in IndexedDB for `userId`. | No | Yes |
| **Login on a new device (Password)** | `AuthContext.login` fetches `/messaging/keys/me/` and unwraps `encrypted_private_key` using the login password, then caches in IndexedDB. | No | Yes |
| **Login on a new device (Email OTP)** | `MessagesPage` detects missing local IndexedDB key + existing server key bundle and prompts once for the account password. | Yes (once per new device) | Yes |
| **Password change (Settings)** | `SettingsPage` calls `rewrapE2EEKeyWithNewPassword(userId, oldPwd, newPwd)` to re-encrypt the same private key without changing `public_key`. | No (uses form inputs) | Yes |
| **Password reset (Forgot Password)** | Old password is unknown; `encrypted_private_key` cannot be unwrapped without it. | N/A | **No** (unless previously unlocked on an existing device or recovery key is added) |
| **Lock Device / Shared Computer** | Clicking **Lock Device** in `MessagesPage` deletes the user's keypair from IndexedDB and clears in-memory decrypted messages. | N/A | Re-unlocked on next password entry |
| **Multiple simultaneous devices** | Supported safely: every device unwraps the same `ECDH` keypair into its own IndexedDB and derives the same shared AES-GCM key. | Only if OTP-only on a new device | Yes |

---

## 2. Multi-Device Safety Notes

- Because every device unwraps the **same** `UserEncryptionKey` (`public_key` + `privateKeyJwk`) rather than generating a new keypair per device, messages sent from Device A are immediately readable on Device B.
- **Account Switching:** Changing `user?.id` clears `decryptedMap`, `messages`, `activeId`, `safetyNumber`, and `peerKeysRef` in `MessagesPage`, preventing any cross-account memory leakage.
- **Device Revocation:** Revoking a session is handled via JWT refresh token blacklisting (`logout`) + clicking **Lock Device** to wipe the local IndexedDB key on that browser.
