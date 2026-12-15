# Vibe Circle: E2EE Threat Model

## 1. Protected Assets

1. **Direct Message Plaintext:** Content of 1:1 direct messages (`is_encrypted=True`).
2. **User Private Keys (`privateKeyJwk`):** ECDH `P-256` private keys stored unwrapped only in the user's trusted browser IndexedDB and wrapped with `PBKDF2`+`AES-GCM` on the server.
3. **Message Integrity:** Tampering with ciphertext, IV, or authentication tags must be rejected.

---

## 2. Trust Boundaries

- **Trusted:** The authenticated user's browser runtime (Web Crypto API + IndexedDB) when free of XSS/malware.
- **Untrusted / Honest-but-Curious:** Database dumps, object storage, network intermediaries, and server logs (must never observe plaintext message content or unwrapped private keys).

---

## 3. Threats & Mitigations

| Threat | Impact | Mitigation | Residual Risk |
| :--- | :--- | :--- | :--- |
| **Database / Backup Leak** | Attacker reads `messaging_message` and `messaging_user_encryption_key`. | Messages contain only AES-GCM ciphertext + IV; `encrypted_private_key` is wrapped with user password (`PBKDF2` 100k SHA-256). | Weak user passwords are vulnerable to offline PBKDF2 brute-force. |
| **Ciphertext / Tag Tampering** | Attacker alters message bytes in transit or DB. | `AES-GCM` 128-bit authentication tag rejects any modified ciphertext or IV (`decryptDirectMessage` returns `null`). | None for 1:1 text. |
| **IV Reuse Attack** | Reusing `(key, iv)` compromises AES-GCM confidentiality. | Client generates fresh 12-byte random IV per message; backend rejects duplicate `encryption_iv` within a conversation. | None for 1:1 text. |
| **Silent Key Replacement (MITM)** | Attacker replaces `public_key` on server to intercept future messages. | Backend rejects `public_key` changes without `confirm_key_reset=true`; client exposes `computeSafetyNumber` for out-of-band verification. | Users who do not verify safety numbers may not notice an explicit key reset. |
| **Cross-User / Removed Member Access** | Unauthorized user reads conversation or keys. | `get_member_or_403` enforces membership on all conversation/message endpoints; `OwnEncryptionKeyView` is scoped to `request.user`. | None. |
| **XSS / Shared Browser Access** | Malicious script or local user reads IndexedDB `privateKeyJwk`. | React escaping + CSP headers + **Lock Device** button to wipe IndexedDB key on shared devices. | If XSS occurs, IndexedDB keys are accessible to same-origin JS. |
| **Metadata / Preview Leakage** | Ciphertext or plaintext leaked in notifications or search index. | `send_message` redacts preview to `'Encrypted message'`; `search_user_messages` excludes `is_encrypted=True`. | Timestamps, sender/recipient IDs, and message counts remain visible to the server (standard for metadata). |
