import { defineValueObject } from '@newt-js/core'
import { z }                 from 'zod'
// --------------------------------------------------------
import { InvalidHomeUrl }    from '../errors/invalid-home-url'

/** auth's own page at an application's address: the home of auth's application, and of those with no client before homes were. */
const AUTH_PAGE = '/'

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]'])

/** A subdomain of localhost is the loopback too (RFC 6761), as each app's host is in development. */
const isLoopback = (hostname: string) => LOOPBACK.has(hostname) || hostname.endsWith('.localhost')

/** auth's page, or absolute, with no user, and https but on the loopback: a browser is sent there. */
function isHomeUrl(text: string): boolean {
  if (text === AUTH_PAGE) {
    return true
  }
  const url = URL.parse(text)
  if (!url || url.username !== '' || url.password !== '') {
    return false
  }
  return url.protocol === 'https:' || (url.protocol === 'http:' && isLoopback(url.hostname))
}

/** Where an application's people go once signed in, when they came from no page of it. */
export const HomeUrl = defineValueObject(
  z.string().trim().max(2000).refine(isHomeUrl).brand<'HomeUrl'>(),
  text => new InvalidHomeUrl(text),
  { authPage: AUTH_PAGE as '/' },
)
export type HomeUrl = z.output<typeof HomeUrl.schema>
