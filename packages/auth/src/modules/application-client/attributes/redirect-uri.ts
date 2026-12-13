import { Text }               from '@newt-js/core'
import { z }                  from 'zod'
// --------------------------------------------------------
import { isLoopback }         from '../../../http'
import { InvalidRedirectUri } from '../errors/invalid-redirect-uri'

/** Absolute, written as a browser writes it (no spaces, no user), never with a fragment, and https but on the loopback (OAuth 2.1 §2.3.1 and §8.4.2). */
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
