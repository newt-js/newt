/** A token, code or secret too long to guess: 32 random bytes, as base64url. */
export function randomToken(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
}

/** What auth keeps of a token too long to guess: its SHA-256, no slow hash; a leaked table opens nothing. */
export function hashOf(token: string): string {
  return new Bun.CryptoHasher('sha256').update(token).digest('hex')
}

/** PKCE's S256 challenge of a verifier: its SHA-256, as base64url. */
export function challengeOf(verifier: string): string {
  return new Bun.CryptoHasher('sha256').update(verifier).digest('base64url')
}
