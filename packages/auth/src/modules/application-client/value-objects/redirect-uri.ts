import { Text }               from '@newt-js/core'
import { z }                  from 'zod'
// --------------------------------------------------------
import { InvalidRedirectUri } from '../errors/invalid-redirect-uri'

/** Where a browser may be sent with a code, http only on this machine (OAuth 2.1 §2.3.1 and §8.4.2). */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]'])

/** A subdomain of localhost is the loopback too (RFC 6761), as each app's host is in development. */
const isLoopback = (hostname: string) => LOOPBACK.has(hostname) || hostname.endsWith('.localhost')

/** Absolute, written as a browser writes it (no spaces, no user), never with a fragment, and https but on the loopback. */
function isRedirectUri(text: string): boolean {
  const url = URL.parse(text)
  if (!url || url.href !== text || url.username !== '' || url.password !== '' || text.includes('#')) {
    return false
  }
  return url.protocol === 'https:' || (url.protocol === 'http:' && isLoopback(url.hostname))
}

/** A uri a client is sent back to, kept as given: it is compared exactly, character by character. */
export class RedirectUri extends Text {

  declare private readonly isRedirectUri: true

  static override readonly rules = z.string().max(2000).refine(isRedirectUri)

  static override invalid(value: unknown): InvalidRedirectUri {
    return new InvalidRedirectUri(String(value))
  }

}
