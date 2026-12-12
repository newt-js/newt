import { ValueObject }               from '@newt-js/core'
import { z }                         from 'zod'
// --------------------------------------------------------
import { InvalidUserCredentialKind } from '../errors/invalid-user-credential-kind'

/** How a credential proves who a user is: today, only a password. */
export class UserCredentialKind extends ValueObject<'password'> {

  declare private readonly isUserCredentialKind: true

  static override readonly rules = z.enum(['password'])

  static readonly password = new UserCredentialKind('password')

  static override invalid(value: unknown): InvalidUserCredentialKind {
    return new InvalidUserCredentialKind(String(value))
  }

}
