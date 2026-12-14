import { ValueObject }                    from '@newt-js/core'
import { z }                              from 'zod'
// --------------------------------------------------------
import { InvalidApplicationRegistration } from '../errors/invalid-application-registration'

/** Who may get in: `closed`, only whom an admin gives access; `open`, anyone who signs up too. */
export class ApplicationRegistration extends ValueObject<'closed' | 'open'> {

  declare private readonly isApplicationRegistration: true

  static override readonly rules = z.enum(['closed', 'open'])

  static readonly closed = new ApplicationRegistration('closed')

  static readonly open = new ApplicationRegistration('open')

  static override invalid(value: unknown): InvalidApplicationRegistration {
    return new InvalidApplicationRegistration(String(value))
  }

}
