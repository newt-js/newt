import { requestHost } from '@newt-js/core/http'

/** Whether the cookies of sessions are secure: unless `.env` says otherwise, as browsers take secure cookies on localhost too. */
export const SECURE_COOKIES = Bun.env.AUTH_COOKIE_SECURE !== 'false'

/** The hosts of this machine, where http is enough. */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * An address a browser may be sent to: with no user, and https but on the loopback, where http is enough. A subdomain of
 * localhost is the loopback too (RFC 6761), as each app's host is in development.
 */
export function isBrowserAddress(url: URL | null): url is URL {
  const isLoopback = url !== null && (LOOPBACK.has(url.hostname) || url.hostname.endsWith('.localhost'))
  return url?.username === '' && url.password === '' && (url.protocol === 'https:' || (url.protocol === 'http:' && isLoopback))
}

/** The host a request came to, which says the application. */
export function hostOf(request: Request): string {
  return requestHost(request) ?? new URL(request.url).host
}

/**
 * A client's id and secret in a Basic header, each half form-urlencoded first (RFC 6749 §2.3.1): empty when they do not
 * decode, and null when the request has no Basic header.
 */
export function basicCredentials(request: Request): { clientId: string, clientSecret: string } | null {
  const [scheme, encoded = ''] = (request.headers.get('authorization') ?? '').split(' ')
  if (scheme?.toLowerCase() !== 'basic') {
    return null
  }
  const decoded = Buffer.from(encoded, 'base64').toString()
  const colon = decoded.indexOf(':')
  const unescape = (text: string) => decodeURIComponent(text.replaceAll('+', ' '))
  try {
    return { clientId: unescape(decoded.slice(0, Math.max(colon, 0))), clientSecret: unescape(decoded.slice(colon + 1)) }
  } catch {
    return { clientId: '', clientSecret: '' }
  }
}
