import { beforeEach, describe, expect, it, vi } from 'vitest'

const serverKeys = new Map<string, Record<string, string>>()
let activeAuthUserId = 'alice'

vi.mock('../../../services/api/apiClient', () => ({
  apiClient: {
    get: vi.fn(async (path: string) => {
      if (path === '/messaging/keys/me/') {
        return serverKeys.get(activeAuthUserId) ?? null
      }
      const match = path.match(/^\/messaging\/keys\/([^/]+)\/$/)
      if (match) {
        const bundle = serverKeys.get(match[1])
        return bundle ? { user_id: match[1], public_key: bundle.public_key } : null
      }
      return null
    }),
    post: vi.fn(async (path: string, body: Record<string, string>) => {
      if (path === '/messaging/keys/me/') {
        serverKeys.set(activeAuthUserId, { ...body })
        return body
      }
      return body
    }),
  },
}))

const idbMemory = new Map<string, unknown>()

function installInMemoryIndexedDB() {
  const makeRequest = <T,>(run: () => T) => {
    const req: {
      result?: T
      error?: unknown
      onsuccess?: (() => void) | null
      onerror?: (() => void) | null
    } = {}
    queueMicrotask(() => {
      try {
        req.result = run()
        req.onsuccess?.()
      } catch (err) {
        req.error = err
        req.onerror?.()
      }
    })
    return req
  }

  const fakeDb = {
    objectStoreNames: { contains: () => true },
    createObjectStore: () => ({}),
    transaction: () => ({
      objectStore: () => ({
        get: (key: string) => makeRequest(() => idbMemory.get(key)),
        put: (val: { userId: string }) => makeRequest(() => {
          idbMemory.set(val.userId, val)
        }),
        delete: (key: string) => makeRequest(() => {
          idbMemory.delete(key)
        }),
      }),
    }),
  }

  Object.defineProperty(globalThis, 'indexedDB', {
    configurable: true,
    writable: true,
    value: {
      open: () => {
        const req: {
          result?: typeof fakeDb
          onsuccess?: (() => void) | null
          onupgradeneeded?: (() => void) | null
          onerror?: (() => void) | null
        } = { result: fakeDb }
        queueMicrotask(() => {
          req.onupgradeneeded?.()
          req.onsuccess?.()
        })
        return req
      },
    },
  })
}

import {
  clearLocalDeviceKey,
  computeSafetyNumber,
  decryptDirectMessage,
  encryptDirectMessage,
  fetchOwnServerKey,
  fetchPeerPublicKey,
  getLocalPublicKeyString,
  hasLocalDeviceKey,
  isE2EESupported,
  resetE2EEKeysWithPassword,
  rewrapE2EEKeyWithNewPassword,
  syncE2EEKeysWithPassword,
} from '../utils/e2ee'

describe('E2EE Production Functions (Phase 14.3)', () => {
  beforeEach(() => {
    serverKeys.clear()
    idbMemory.clear()
    installInMemoryIndexedDB()
  })

  it('1-3. Alice and Bob encrypt/decrypt bidirectionally and sender decrypts own message', async () => {
    activeAuthUserId = 'alice'
    await syncE2EEKeysWithPassword('alice', 'AliceStrongPass1!')
    activeAuthUserId = 'bob'
    await syncE2EEKeysWithPassword('bob', 'BobStrongPass1!')

    const alicePub = (await fetchPeerPublicKey('alice'))!
    const bobPub = (await fetchPeerPublicKey('bob'))!

    // Alice -> Bob
    const encA = await encryptDirectMessage('alice', bobPub, 'Hello Bob', {
      conversationId: 'conv-1',
      recipientId: 'bob',
    })
    expect(encA).not.toBeNull()
    expect(encA!.content.startsWith('v2:')).toBe(true)

    const decBob = await decryptDirectMessage('bob', alicePub, encA!.content, encA!.encryption_iv, {
      conversationId: 'conv-1',
      senderId: 'alice',
      recipientId: 'bob',
    })
    expect(decBob).toBe('Hello Bob')

    // Sender self-decryption
    const decAliceSelf = await decryptDirectMessage(
      'alice',
      bobPub,
      encA!.content,
      encA!.encryption_iv,
      { conversationId: 'conv-1', senderId: 'alice', recipientId: 'bob' },
    )
    expect(decAliceSelf).toBe('Hello Bob')

    // Bob -> Alice
    const encB = await encryptDirectMessage('bob', alicePub, 'Hi Alice', {
      conversationId: 'conv-1',
      recipientId: 'alice',
    })
    const decAlice = await decryptDirectMessage('alice', bobPub, encB!.content, encB!.encryption_iv, {
      conversationId: 'conv-1',
      senderId: 'bob',
      recipientId: 'alice',
    })
    expect(decAlice).toBe('Hi Alice')
  })

  it('4-7. Rejects wrong conversation, altered AAD sender, tampered ciphertext, and modified IV', async () => {
    activeAuthUserId = 'alice'
    await syncE2EEKeysWithPassword('alice', 'AliceStrongPass1!')
    activeAuthUserId = 'bob'
    await syncE2EEKeysWithPassword('bob', 'BobStrongPass1!')

    const alicePub = (await fetchPeerPublicKey('alice'))!
    const bobPub = (await fetchPeerPublicKey('bob'))!

    const enc = (await encryptDirectMessage('alice', bobPub, 'Secret', {
      conversationId: 'conv-1',
      recipientId: 'bob',
    }))!

    // Different conversation salt/AAD fails
    expect(
      await decryptDirectMessage('bob', alicePub, enc.content, enc.encryption_iv, {
        conversationId: 'conv-2',
        senderId: 'alice',
        recipientId: 'bob',
      }),
    ).toBeNull()

    // Altered sender in AAD fails
    expect(
      await decryptDirectMessage('bob', alicePub, enc.content, enc.encryption_iv, {
        conversationId: 'conv-1',
        senderId: 'mallory',
        recipientId: 'bob',
      }),
    ).toBeNull()

    // Tampered ciphertext fails
    const raw = atob(enc.content.slice(3))
    const tampered = `v2:${btoa(`${raw.slice(0, -1)}${String.fromCharCode(raw.charCodeAt(raw.length - 1) ^ 0xff)}`)}`
    expect(
      await decryptDirectMessage('bob', alicePub, tampered, enc.encryption_iv, {
        conversationId: 'conv-1',
        senderId: 'alice',
        recipientId: 'bob',
      }),
    ).toBeNull()

    // Modified IV fails
    const badIv = btoa('123456789012')
    expect(
      await decryptDirectMessage('bob', alicePub, enc.content, badIv, {
        conversationId: 'conv-1',
        senderId: 'alice',
        recipientId: 'bob',
      }),
    ).toBeNull()
  })

  it('8-12. Handles locked sender key, missing/invalid peer key, invalid base64, and unsupported crypto', async () => {
    activeAuthUserId = 'alice'
    await syncE2EEKeysWithPassword('alice', 'AliceStrongPass1!')
    activeAuthUserId = 'bob'
    await syncE2EEKeysWithPassword('bob', 'BobStrongPass1!')
    const bobPub = (await fetchPeerPublicKey('bob'))!

    // Locked sender key blocks encryption
    await clearLocalDeviceKey('alice')
    expect(await hasLocalDeviceKey('alice')).toBe(false)
    expect(
      await encryptDirectMessage('alice', bobPub, 'Blocked', {
        conversationId: 'conv-1',
        recipientId: 'bob',
      }),
    ).toBeNull()

    // Unlock on new device with password restores decryption
    activeAuthUserId = 'alice'
    await syncE2EEKeysWithPassword('alice', 'AliceStrongPass1!')
    expect(await hasLocalDeviceKey('alice')).toBe(true)

    // Invalid public key & invalid base64 rejected
    await expect(
      encryptDirectMessage('alice', 'not-valid-json', 'Test', {
        conversationId: 'conv-1',
        recipientId: 'bob',
      }),
    ).rejects.toThrow()
    expect(
      await decryptDirectMessage('alice', bobPub, 'v2:!!!bad-base64!!!', btoa('123456789012'), {
        conversationId: 'conv-1',
        senderId: 'bob',
        recipientId: 'alice',
      }),
    ).toBeNull()

    // Unsupported browser (no indexedDB) reports unsupported
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: undefined })
    expect(isE2EESupported()).toBe(false)
    expect(
      await encryptDirectMessage('alice', bobPub, 'Blocked', {
        conversationId: 'conv-1',
        recipientId: 'bob',
      }),
    ).toBeNull()
  })

  it('13-16. Supports legacy V1 messages, unique 12-byte IVs, password rewrap, and symmetric safety numbers', async () => {
    activeAuthUserId = 'alice'
    await syncE2EEKeysWithPassword('alice', 'AliceOldPass1!')
    activeAuthUserId = 'bob'
    await syncE2EEKeysWithPassword('bob', 'BobStrongPass1!')

    const alicePub = (await getLocalPublicKeyString('alice'))!
    const bobPub = (await getLocalPublicKeyString('bob'))!

    // Legacy V1 (no context) remains decryptable
    const v1Enc = (await encryptDirectMessage('alice', bobPub, 'Legacy V1'))!
    expect(v1Enc.content.startsWith('v2:')).toBe(false)
    expect(await decryptDirectMessage('bob', alicePub, v1Enc.content, v1Enc.encryption_iv)).toBe(
      'Legacy V1',
    )

    // Fresh 12-byte IVs on repeated encryptions
    const ivSet = new Set<string>()
    for (let i = 0; i < 10; i += 1) {
      const msg = (await encryptDirectMessage('alice', bobPub, `Msg ${i}`, {
        conversationId: 'conv-1',
        recipientId: 'bob',
      }))!
      expect(atob(msg.encryption_iv).length).toBe(12)
      ivSet.add(msg.encryption_iv)
    }
    expect(ivSet.size).toBe(10)

    // Password change re-wraps private key without changing public key
    activeAuthUserId = 'alice'
    await rewrapE2EEKeyWithNewPassword('alice', 'AliceOldPass1!', 'AliceNewPass2!')
    await clearLocalDeviceKey('alice')
    await syncE2EEKeysWithPassword('alice', 'AliceNewPass2!')
    expect(await getLocalPublicKeyString('alice')).toBe(alicePub)

    // Symmetric safety numbers
    expect(await computeSafetyNumber(alicePub, bobPub)).toBe(
      await computeSafetyNumber(bobPub, alicePub),
    )
  })

  it('17. Treats empty {} server envelope from /messaging/keys/me/ as null and supports explicit key reset', async () => {
    activeAuthUserId = 'charlie'
    serverKeys.set('charlie', {} as unknown as Record<string, string>)

    expect(await fetchOwnServerKey()).toBeNull()
    await syncE2EEKeysWithPassword('charlie', 'CharliePass1!')
    expect(await hasLocalDeviceKey('charlie')).toBe(true)

    const firstPub = (await getLocalPublicKeyString('charlie'))!
    await resetE2EEKeysWithPassword('charlie', 'CharliePass1!')
    const secondPub = (await getLocalPublicKeyString('charlie'))!
    expect(secondPub).not.toBe(firstPub)
  })
})
