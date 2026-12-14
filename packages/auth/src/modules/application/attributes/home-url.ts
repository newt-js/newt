import { Text }             from '@newt-js/core'
import { z }                from 'zod'
// --------------------------------------------------------
import { isBrowserAddress } from '../../../http'
import { InvalidHomeUrl }   from '../errors/invalid-home-url'

/** auth's own page at an application's address: the home of auth's application, and of those with no client before homes were. */
const AUTH_PAGE = '/'

/** auth's page, or absolute, with no user, and https but on the loopback: a browser is sent there. */
function isHomeUrl(text: string): boolean {
  return text === AUTH_PAGE || isBrowserAddress(URL.parse(text))
}

/** Where an application's people go once signed in, when they came from no page of it. */
export class HomeUrl extends Text {

  declare private readonly isHomeUrl: true

  static override readonly rules = z.string().trim().max(2000).refine(isHomeUrl)

  static override invalid(value: unknown): InvalidHomeUrl {
    return new InvalidHomeUrl(String(value))
  }

  /** auth's own page, as a home. */
  static readonly authPage = new HomeUrl(AUTH_PAGE)

  /** Whether it is auth's own page. */
  isAuthPage(): boolean {
    return this.value === AUTH_PAGE
  }

}
