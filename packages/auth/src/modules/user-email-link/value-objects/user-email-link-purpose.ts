import { defineValueObject }           from '@newt-js/core'
import { z }                           from 'zod'
// --------------------------------------------------------
import { InvalidUserEmailLinkPurpose } from '../errors/invalid-user-email-link-purpose'

/** What a link is for: the first password of someone let in, or a new one in place of one lost. Later, verifying an email. */
export const UserEmailLinkPurpose = defineValueObject(
  z.enum(['access', 'reset']),
  text => new InvalidUserEmailLinkPurpose(text),
  { access: 'access' as const, reset: 'reset' as const },
)
export type UserEmailLinkPurpose = z.output<typeof UserEmailLinkPurpose.schema>
