import { defineValueObject }              from '@newt-js/core'
import { z }                              from 'zod'
// --------------------------------------------------------
import { InvalidApplicationRegistration } from '../errors/invalid-application-registration'

/** Who may get in: `closed`, only whom an admin gives access; `open`, anyone who signs up too. */
export const ApplicationRegistration = defineValueObject(
  z.enum(['closed', 'open']),
  text => new InvalidApplicationRegistration(text),
  { closed: 'closed' as const, open: 'open' as const },
)
export type ApplicationRegistration = z.output<typeof ApplicationRegistration.schema>
