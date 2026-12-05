import { z } from 'zod'

/** How long a browser has to go to auth and come back: as auth's own attempts. */
export const PENDING_LIFETIME_MS = 10 * 60 * 1000

/** What a sign-in keeps while the browser is at auth: never seen by it, as it travels sealed in a cookie. */
export type PendingSignIn = {
  state: string,
  nonce: string,
  codeVerifier: string,
  returnTo: string,
  expiresAt: number,
}

const PENDING = z.object({
  state: z.string(),
  nonce: z.string(),
  codeVerifier: z.string(),
  returnTo: z.string(),
  expiresAt: z.number(),
})

/** AES-GCM's nonce, 12 bytes. */
const IV_BYTES = 12

/** What tells these keys apart from any other made from the same secret. */
const KEY_INFO = new TextEncoder().encode('newt-auth-client pending sign-in')

/**
 * The key that seals pending sign-ins, made from the client's secret: only its backend has it (auth keeps only its hash),
 * so no one else can make or read one, and there is no other secret to set.
 */
async function keyOf(clientSecret: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(clientSecret), 'HKDF', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: KEY_INFO },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** A pending sign-in, encrypted and signed for one client: a cookie's value. */
export async function seal(pending: PendingSignIn, { clientId, clientSecret }: { clientId: string, clientSecret: string }): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const plain = new TextEncoder().encode(JSON.stringify(pending))
  const key = await keyOf(clientSecret)
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(clientId) }, key, plain)
  return Buffer.concat([iv, new Uint8Array(sealed)]).toString('base64url')
}

/** The pending sign-in of a cookie's value, if this client sealed it; null if anyone touched it or it is not one. */
export async function unseal(value: string, { clientId, clientSecret }: { clientId: string, clientSecret: string }): Promise<PendingSignIn | null> {
  const bytes = Buffer.from(value, 'base64url')
  // A tag of 16 bytes at least, after the nonce: anything shorter is no sealed value.
  if (bytes.length <= IV_BYTES + 16 || value.length > 2048) {
    return null
  }
  try {
    const key = await keyOf(clientSecret)
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.subarray(0, IV_BYTES), additionalData: new TextEncoder().encode(clientId) },
      key,
      bytes.subarray(IV_BYTES),
    )
    const parsed = PENDING.safeParse(JSON.parse(new TextDecoder().decode(plain)))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
