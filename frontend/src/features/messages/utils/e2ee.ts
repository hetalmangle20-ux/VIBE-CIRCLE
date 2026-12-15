import { apiClient } from '../../../services/api/apiClient'

export interface ServerEncryptionKeyBundle {
  public_key: string
  encrypted_private_key: string
  key_salt: string
  key_iv: string
}

interface StoredDeviceKeyPair {
  userId: string
  publicKeyJwk: JsonWebKey
  privateKeyJwk: JsonWebKey
}

const DB_NAME = 'vc_e2ee_db'
const STORE_NAME = 'keys'
const PBKDF2_ITERATIONS = 100_000

function hasSubtleCrypto(): boolean {
  return typeof globalThis !== 'undefined' && Boolean(globalThis.crypto?.subtle)
}

export function isE2EESupported(): boolean {
  return hasSubtleCrypto() && typeof indexedDB !== 'undefined'
}

function isCryptoSupported(): boolean {
  return isE2EESupported()
}

function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let binary = ''
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i])
  }
  return btoa(binary)
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64)
  const buf = new ArrayBuffer(binary.length)
  const bytes = new Uint8Array(buf)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME, { keyPath: 'userId' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function getStoredKeyPair(userId: string): Promise<StoredDeviceKeyPair | null> {
  if (!isCryptoSupported()) return null
  try {
    const db = await openKeyDb()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(userId)
      req.onsuccess = () => resolve((req.result as StoredDeviceKeyPair | undefined) ?? null)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return null
  }
}

async function saveStoredKeyPair(record: StoredDeviceKeyPair): Promise<void> {
  if (!isCryptoSupported()) return
  const db = await openKeyDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    const req = tx.objectStore(STORE_NAME).put(record)
    req.onsuccess = () => resolve()
    req.onerror = () => reject(req.error)
  })
}

async function deriveWrappingKey(password: string, saltBytes: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const enc = new TextEncoder()
  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function hasLocalDeviceKey(userId: string): Promise<boolean> {
  const stored = await getStoredKeyPair(userId)
  return Boolean(stored?.privateKeyJwk)
}

export async function fetchOwnServerKey(): Promise<ServerEncryptionKeyBundle | null> {
  const data = await apiClient.get<Partial<ServerEncryptionKeyBundle> | null>('/messaging/keys/me/')
  if (
    !data ||
    typeof data.public_key !== 'string' ||
    !data.public_key ||
    typeof data.encrypted_private_key !== 'string' ||
    !data.encrypted_private_key ||
    typeof data.key_salt !== 'string' ||
    !data.key_salt ||
    typeof data.key_iv !== 'string' ||
    !data.key_iv
  ) {
    return null
  }
  return data as ServerEncryptionKeyBundle
}

export async function fetchPeerPublicKey(userId: string): Promise<string | null> {
  const data = await apiClient.get<{ user_id?: string; public_key?: string } | null>(
    `/messaging/keys/${userId}/`,
  )
  return typeof data?.public_key === 'string' && data.public_key ? data.public_key : null
}

async function createAndUploadKeyPair(
  userId: string,
  password: string,
  confirmKeyReset = false,
): Promise<void> {
  const keyPair = await window.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits'],
  )
  const publicKeyJwk = await window.crypto.subtle.exportKey('jwk', keyPair.publicKey)
  const privateKeyJwk = await window.crypto.subtle.exportKey('jwk', keyPair.privateKey)

  const salt = window.crypto.getRandomValues(new Uint8Array(16))
  const iv = window.crypto.getRandomValues(new Uint8Array(12))
  const wrappingKey = await deriveWrappingKey(password, salt)
  const encryptedPrivateBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    wrappingKey,
    new TextEncoder().encode(JSON.stringify(privateKeyJwk)),
  )

  await apiClient.post('/messaging/keys/me/', {
    public_key: JSON.stringify(publicKeyJwk),
    encrypted_private_key: toBase64(encryptedPrivateBuf),
    key_salt: toBase64(salt),
    key_iv: toBase64(iv),
    ...(confirmKeyReset ? { confirm_key_reset: true } : {}),
  })

  await saveStoredKeyPair({ userId, publicKeyJwk, privateKeyJwk })
}

/**
 * Unwraps an existing server-backed E2EE key with the user's password, or
 * generates and backs up a new ECDH keypair if none exists on the server yet.
 */
export async function syncE2EEKeysWithPassword(userId: string, password: string): Promise<void> {
  if (!isCryptoSupported() || !password) return

  const serverBundle = await fetchOwnServerKey().catch(() => null)

  if (serverBundle) {
    const wrappingKey = await deriveWrappingKey(password, fromBase64(serverBundle.key_salt))
    const decryptedBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(serverBundle.key_iv) },
      wrappingKey,
      fromBase64(serverBundle.encrypted_private_key),
    )
    const privateKeyJwk = JSON.parse(new TextDecoder().decode(decryptedBuf)) as JsonWebKey
    const publicKeyJwk = JSON.parse(serverBundle.public_key) as JsonWebKey
    await saveStoredKeyPair({ userId, publicKeyJwk, privateKeyJwk })
    return
  }

  await createAndUploadKeyPair(userId, password, false)
}

/**
 * Replaces the user's server-backed E2EE keypair with a new one protected by the
 * supplied password. Historical messages encrypted for the previous key cannot be
 * decrypted with the new key.
 */
export async function resetE2EEKeysWithPassword(userId: string, password: string): Promise<void> {
  if (!isCryptoSupported()) {
    throw new Error('Web Crypto and IndexedDB are required to reset encryption keys.')
  }
  if (!password) {
    throw new Error('Please enter your current account password to protect the new key.')
  }
  await createAndUploadKeyPair(userId, password, true)
}

export async function clearLocalDeviceKey(userId: string): Promise<void> {
  if (!isCryptoSupported()) return
  try {
    const db = await openKeyDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const req = tx.objectStore(STORE_NAME).delete(userId)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  } catch {
    // Ignore cleanup errors on unsupported contexts
  }
}

export async function getLocalPublicKeyString(userId: string): Promise<string | null> {
  const stored = await getStoredKeyPair(userId)
  return stored?.publicKeyJwk ? JSON.stringify(stored.publicKeyJwk) : null
}

/**
 * Re-wraps the user's existing E2EE private key under a new password without changing
 * the public key, preserving decryption access to all historical messages on new devices.
 */
export async function rewrapE2EEKeyWithNewPassword(
  userId: string,
  oldPassword: string,
  newPassword: string,
): Promise<void> {
  if (!isCryptoSupported() || !oldPassword || !newPassword) return

  let stored = await getStoredKeyPair(userId)
  if (!stored) {
    await syncE2EEKeysWithPassword(userId, oldPassword)
    stored = await getStoredKeyPair(userId)
  }
  if (!stored) return

  const salt = window.crypto.getRandomValues(new Uint8Array(16))
  const iv = window.crypto.getRandomValues(new Uint8Array(12))
  const wrappingKey = await deriveWrappingKey(newPassword, salt)
  const encryptedPrivateBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    wrappingKey,
    new TextEncoder().encode(JSON.stringify(stored.privateKeyJwk)),
  )

  await apiClient.post('/messaging/keys/me/', {
    public_key: JSON.stringify(stored.publicKeyJwk),
    encrypted_private_key: toBase64(encryptedPrivateBuf),
    key_salt: toBase64(salt),
    key_iv: toBase64(iv),
  })
}

export async function computeSafetyNumber(
  myPublicKeyStr: string,
  peerPublicKeyStr: string,
): Promise<string | null> {
  if (!hasSubtleCrypto()) return null
  try {
    const a = JSON.parse(myPublicKeyStr) as { x?: string; y?: string }
    const b = JSON.parse(peerPublicKeyStr) as { x?: string; y?: string }
    const pair = [`${a.x ?? ''}.${a.y ?? ''}`, `${b.x ?? ''}.${b.y ?? ''}`].sort()
    const digest = await globalThis.crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(pair.join('|')),
    )
    const bytes = new Uint8Array(digest)
    const hex = Array.from(bytes.slice(0, 12))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
    return hex.match(/.{1,4}/g)?.join(' ') ?? hex
  } catch {
    return null
  }
}

async function deriveLegacySharedAesKey(
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyStr: string,
): Promise<CryptoKey> {
  const myPrivateKey = await globalThis.crypto.subtle.importKey(
    'jwk',
    myPrivateKeyJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveKey'],
  )
  const peerPublicKey = await globalThis.crypto.subtle.importKey(
    'jwk',
    JSON.parse(peerPublicKeyStr) as JsonWebKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )
  return globalThis.crypto.subtle.deriveKey(
    { name: 'ECDH', public: peerPublicKey },
    myPrivateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function deriveDirectionalConversationKey(
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyStr: string,
  conversationId: string,
  senderId: string,
  recipientId: string,
): Promise<CryptoKey> {
  const { key_ops: _privOps, ...privJwk } = myPrivateKeyJwk
  const myPrivateKey = await globalThis.crypto.subtle.importKey(
    'jwk',
    privJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits'],
  )
  const { key_ops: _pubOps, ...pubJwk } = JSON.parse(peerPublicKeyStr) as JsonWebKey
  const peerPublicKey = await globalThis.crypto.subtle.importKey(
    'jwk',
    pubJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )
  const sharedBits = await globalThis.crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerPublicKey },
    myPrivateKey,
    256,
  )
  const hkdfBase = await globalThis.crypto.subtle.importKey(
    'raw',
    sharedBits,
    'HKDF',
    false,
    ['deriveKey'],
  )
  const enc = new TextEncoder()
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: enc.encode(conversationId),
      info: enc.encode(`VIBE-CIRCLE-E2EE-V2|${senderId}|${recipientId}`),
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

function buildMessageAad(conversationId: string, senderId: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(`${conversationId}|${senderId}`)
  const buf = new ArrayBuffer(encoded.byteLength)
  const out = new Uint8Array(buf)
  out.set(encoded)
  return out
}

export async function encryptDirectMessage(
  myUserId: string,
  peerPublicKeyStr: string,
  plaintext: string,
  context?: { conversationId: string; recipientId: string },
): Promise<{ content: string; encryption_iv: string; is_encrypted: boolean } | null> {
  if (!isCryptoSupported()) return null
  const stored = await getStoredKeyPair(myUserId)
  if (!stored) return null

  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))
  if (context?.conversationId && context?.recipientId) {
    const aesKey = await deriveDirectionalConversationKey(
      stored.privateKeyJwk,
      peerPublicKeyStr,
      context.conversationId,
      myUserId,
      context.recipientId,
    )
    const cipherBuf = await globalThis.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData: buildMessageAad(context.conversationId, myUserId),
      },
      aesKey,
      new TextEncoder().encode(plaintext),
    )
    return {
      content: `v2:${toBase64(cipherBuf)}`,
      encryption_iv: toBase64(iv),
      is_encrypted: true,
    }
  }

  const aesKey = await deriveLegacySharedAesKey(stored.privateKeyJwk, peerPublicKeyStr)
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    new TextEncoder().encode(plaintext),
  )
  return {
    content: toBase64(cipherBuf),
    encryption_iv: toBase64(iv),
    is_encrypted: true,
  }
}

export async function decryptDirectMessage(
  myUserId: string,
  peerPublicKeyStr: string,
  ciphertextB64: string,
  ivB64: string,
  context?: { conversationId: string; senderId: string; recipientId: string },
): Promise<string | null> {
  if (!isCryptoSupported() || !ciphertextB64 || !ivB64) return null
  const stored = await getStoredKeyPair(myUserId)
  if (!stored) return null

  try {
    if (ciphertextB64.startsWith('v2:') && context?.conversationId && context?.senderId && context?.recipientId) {
      const aesKey = await deriveDirectionalConversationKey(
        stored.privateKeyJwk,
        peerPublicKeyStr,
        context.conversationId,
        context.senderId,
        context.recipientId,
      )
      const plainBuf = await globalThis.crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: fromBase64(ivB64),
          additionalData: buildMessageAad(context.conversationId, context.senderId),
        },
        aesKey,
        fromBase64(ciphertextB64.slice(3)),
      )
      return new TextDecoder().decode(plainBuf)
    }

    const aesKey = await deriveLegacySharedAesKey(stored.privateKeyJwk, peerPublicKeyStr)
    const plainBuf = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(ivB64) },
      aesKey,
      fromBase64(ciphertextB64),
    )
    return new TextDecoder().decode(plainBuf)
  } catch {
    return null
  }
}
