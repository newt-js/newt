import { ValueObject }                 from '@newt-js/core'
import { z }                           from 'zod'
// --------------------------------------------------------
import { InvalidUserEmailLinkPurpose } from '../errors/invalid-user-email-link-purpose'

/** What a link is for: the first password of someone let in, or a new one in place of one lost. Later, verifying an email. */
export class UserEmailLinkPurpose extends ValueObject<'access' | 'reset'> {

  declare private readonly isUserEmailLinkPurpose: true

  static override readonly rules = z.enum(['access', 'reset'])

  static readonly access = new UserEmailLinkPurpose('access')

  static readonly reset = new UserEmailLinkPurpose('reset')

  static override invalid(value: unknown): InvalidUserEmailLinkPurpose {
    return new InvalidUserEmailLinkPurpose(String(value))
  }

}
