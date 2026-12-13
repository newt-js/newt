import type { Actor }       from '../../domain/actor/actor'
import type { HttpRequest } from './request'

/** Who sent a request, or null for nobody signed in. */
export type Authenticator = (request: HttpRequest) => Promise<Actor | null>

/** Who sent a request, by the bearer token in its Authorization, as `verify` says. */
export function bearerAuthenticator(verify: (token: string) => Promise<Actor | null>): Authenticator {
  return async request => {
    const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1]
    return token ? verify(token) : null
  }
}

/** How a session cookie is set: secure over https, and for how long, at which path and domain. */
export type SessionCookieOptions = {
  secure: boolean
  maxAgeSeconds: number
  path?: string
  domain?: string | undefined
}

/**
 * The name a session cookie goes by: `__Host-<name>` when it can, secure, at path `/` and with no domain. The browser
 * then keeps it only from this host over https, so no other host, nor a page over http, can plant one of its own.
 */
export function sessionCookieName(name: string, { secure, path = '/', domain }: Omit<SessionCookieOptions, 'maxAgeSeconds'>): string {
  return secure && path === '/' && !domain ? `__Host-${name}` : name
}

/** A cookie of a session: never read by scripts, nor sent by another site's requests, and `__Host-` when it can be. */
export function setSessionCookie(request: HttpRequest, name: string, value: string, { secure, maxAgeSeconds, path = '/', domain }: SessionCookieOptions): void {
  const kept = sessionCookieName(name, { secure, path, domain })
  request.cookies.set(kept, value, { httpOnly: true, sameSite: 'lax', secure, path, maxAge: maxAgeSeconds, ...domain ? { domain } : {} })
}

/** The value of a session cookie set with `setSessionCookie` and these options, or null when the browser sent none. */
export function readSessionCookie(request: HttpRequest, name: string, options: Omit<SessionCookieOptions, 'maxAgeSeconds'>): string | null {
  return request.cookies.get(sessionCookieName(name, options)) ?? null
}

/** Clears a session cookie set with these options: the same cookie, empty and already gone. */
export function clearSessionCookie(request: HttpRequest, name: string, options: Omit<SessionCookieOptions, 'maxAgeSeconds'>): void {
  setSessionCookie(request, name, '', { ...options, maxAgeSeconds: 0 })
}
