# Vibe Circle: E2EE Key Management Specification

## 1. Key Hierarchy

1. **Identity / Agreement Keypair (`ECDH P-256`):**
   - Generated client-side in the browser via `window.crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey'])`.
   - Exported as JWK (`publicKeyJwk`, `privateKeyJwk`).
   - Private key component `d` is **never** sent in plaintext to the server.

2. **Key-Encryption Key (KEK):**
   - Derived client-side from the user's login password using `PBKDF2` (`SHA-256`, `100,000` iterations) and a random 16-byte `key_salt`.
   - Used with `AES-GCM 256` and a random 12-byte `key_iv` to wrap `privateKeyJwk` into `encrypted_private_key`.

3. **Per-Conversation Shared Key (`AES-GCM 256`):**
   - Derived dynamically on the client via `ECDH` from `(myPrivateKey, peerPublicKey)`.
   - Both sender and recipient derive the identical 256-bit AES-GCM key, allowing both to encrypt and decrypt messages in their 1:1 conversation.

---

## 2. Backend Storage (`messaging_user_encryption_key`)

- Model: `UserEncryptionKey` (`OneToOneField` to `User`).
- Fields:
  - `public_key`: JSON-encoded ECDH `P-256` JWK (`kty`, `crv`, `x`, `y`; `d` explicitly forbidden).
  - `encrypted_private_key`: Base64 AES-GCM ciphertext (`>= 32` bytes).
  - `key_salt`: Base64 PBKDF2 salt (`>= 16` bytes).
  - `key_iv`: Base64 AES-GCM IV (`12` bytes).

---

## 3. API Endpoints & Controls

| Endpoint | Methods | Auth | Controls |
| :--- | :--- | :--- | :--- |
| `/api/v1/messaging/keys/me/` | `GET`, `POST`, `PUT` | `IsAuthenticated` | Scoped strictly to `request.user`. Validates JWK structure, base64 encoding, salt/IV lengths, and blocks silent `public_key` replacement unless `confirm_key_reset=true`. |
| `/api/v1/messaging/keys/<user_id>/` | `GET` | `IsAuthenticated` | Read-only. Returns `{ user_id, public_key }` only; never exposes `encrypted_private_key`, `key_salt`, or `key_iv`. |

---

## 4. Safety Number Verification

- `computeSafetyNumber(myPublicKeyStr, peerPublicKeyStr)` sorts the canonical `x.y` coordinates of both users' `P-256` public keys, hashes them with `SHA-256`, and displays the grouped hex fingerprint in the chat header.
- Any change to either user's `public_key` immediately changes the safety number, making key rotation/replacement observable out-of-band.
