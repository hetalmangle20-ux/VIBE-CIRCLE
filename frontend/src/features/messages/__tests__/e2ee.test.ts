import { describe, expect, it } from 'vitest'
import { computeSafetyNumber } from '../utils/e2ee'

async function generateTestKeyPair() {
  const pair = await globalThis.crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveKey', 'deriveBits'],
  )
  return {
    pair,
    publicKeyStr: JSON.stringify(await globalThis.crypto.subtle.exportKey('jwk', pair.publicKey)),
  }
}

async function deriveSharedAes(privateKey: CryptoKey, peerPublicKeyStr: string) {
  const peerPub = await globalThis.crypto.subtle.importKey(
    'jwk',
    JSON.parse(peerPublicKeyStr) as JsonWebKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )
  return globalThis.crypto.subtle.deriveKey(
    { name: 'ECDH', public: peerPub },
    privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

describe('E2EE Cryptographic Guarantees', () => {
  it('encrypts with AES-GCM 256 + ECDH P-256 so sender & recipient decrypt, others fail', async () => {
    const alice = await generateTestKeyPair()
    const bob = await generateTestKeyPair()
    const mallory = await generateTestKeyPair()

    const aliceToBobKey = await deriveSharedAes(alice.pair.privateKey, bob.publicKeyStr)
    const bobFromAliceKey = await deriveSharedAes(bob.pair.privateKey, alice.publicKeyStr)
    const malloryKey = await deriveSharedAes(mallory.pair.privateKey, alice.publicKeyStr)

    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))
    const plaintext = 'Confidential Vibe Circle message'
    const ciphertext = new Uint8Array(
      await globalThis.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        aliceToBobKey,
        new TextEncoder().encode(plaintext),
      ),
    )

    // Recipient decrypts
    const bobPlain = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      bobFromAliceKey,
      ciphertext,
    )
    expect(new TextDecoder().decode(bobPlain)).toBe(plaintext)

    // Sender can also decrypt their own sent message using (alicePriv, bobPub)
    const aliceSelfPlain = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      aliceToBobKey,
      ciphertext,
    )
    expect(new TextDecoder().decode(aliceSelfPlain)).toBe(plaintext)

    // Wrong key (Mallory) fails
    await expect(
      globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, malloryKey, ciphertext),
    ).rejects.toThrow()

    // Modified auth tag / ciphertext fails
    const tampered = new Uint8Array(ciphertext)
    tampered[tampered.length - 1] ^= 0xff
    await expect(
      globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, bobFromAliceKey, tampered),
    ).rejects.toThrow()

    // Wrong IV fails
    const wrongIv = globalThis.crypto.getRandomValues(new Uint8Array(12))
    await expect(
      globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv: wrongIv }, bobFromAliceKey, ciphertext),
    ).rejects.toThrow()
  })

  it('produces symmetric safety numbers and detects public key changes', async () => {
    const alice = await generateTestKeyPair()
    const bob = await generateTestKeyPair()
    const bobRotated = await generateTestKeyPair()

    const snAB = await computeSafetyNumber(alice.publicKeyStr, bob.publicKeyStr)
    const snBA = await computeSafetyNumber(bob.publicKeyStr, alice.publicKeyStr)
    const snRotated = await computeSafetyNumber(alice.publicKeyStr, bobRotated.publicKeyStr)

    expect(snAB).toBeTruthy()
    expect(snAB).toBe(snBA)
    expect(snRotated).not.toBe(snAB)
  })

  it('derives HKDF-SHA-256 directional keys and binds AAD to conversation and sender', async () => {
    const alice = await generateTestKeyPair()
    const bob = await generateTestKeyPair()
    const enc = new TextEncoder()

    const deriveV2 = async (priv: CryptoKey, peerPubStr: string, convId: string, sId: string, rId: string) => {
      const peerPub = await globalThis.crypto.subtle.importKey(
        'jwk',
        JSON.parse(peerPubStr) as JsonWebKey,
        { name: 'ECDH', namedCurve: 'P-256' },
        false,
        [],
      )
      const bits = await globalThis.crypto.subtle.deriveBits({ name: 'ECDH', public: peerPub }, priv, 256)
      const base = await globalThis.crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey'])
      return globalThis.crypto.subtle.deriveKey(
        {
          name: 'HKDF',
          hash: 'SHA-256',
          salt: enc.encode(convId),
          info: enc.encode(`VIBE-CIRCLE-E2EE-V2|${sId}|${rId}`),
        },
        base,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
      )
    }

    const sendKey = await deriveV2(alice.pair.privateKey, bob.publicKeyStr, 'conv-1', 'alice', 'bob')
    const recvKey = await deriveV2(bob.pair.privateKey, alice.publicKeyStr, 'conv-1', 'alice', 'bob')
    const wrongConvKey = await deriveV2(bob.pair.privateKey, alice.publicKeyStr, 'conv-2', 'alice', 'bob')

    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12))
    const aad = enc.encode('conv-1|alice')
    const cipher = await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      sendKey,
      enc.encode('HKDF + AAD secret'),
    )

    const plain = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: aad },
      recvKey,
      cipher,
    )
    expect(new TextDecoder().decode(plain)).toBe('HKDF + AAD secret')

    // Wrong AAD (replayed to another conversation) must fail
    await expect(
      globalThis.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv, additionalData: enc.encode('conv-2|alice') },
        recvKey,
        cipher,
      ),
    ).rejects.toThrow()

    // Wrong conversation HKDF salt must fail
    await expect(
      globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad }, wrongConvKey, cipher),
    ).rejects.toThrow()
  })
})
