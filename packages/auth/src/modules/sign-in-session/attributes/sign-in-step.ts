import { ValueObject }       from '@newt-js/core'
import { z }                 from 'zod'
// --------------------------------------------------------
import { InvalidSignInStep } from '../errors/invalid-sign-in-step'

/** How one signed in: the steps of the attempt that opened the session, its `amr`. */
export class SignInStep extends ValueObject<'password'> {

  declare private readonly isSignInStep: true

  static override readonly rules = z.enum(['password'])

  static readonly password = new SignInStep('password')

  static override invalid(value: unknown): InvalidSignInStep {
    return new InvalidSignInStep(String(value))
  }

}
