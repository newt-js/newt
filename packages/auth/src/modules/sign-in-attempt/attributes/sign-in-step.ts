import { ValueObject }       from '@newt-js/core'
import { z }                 from 'zod'
// --------------------------------------------------------
import { InvalidSignInStep } from '../errors/invalid-sign-in-step'

/** A step of a sign-in: today, only a password. The steps done are the session's `amr`. */
export class SignInStep extends ValueObject<'password'> {

  declare private readonly isSignInStep: true

  static override readonly rules = z.enum(['password'])

  static readonly password = new SignInStep('password')

  static override invalid(value: unknown): InvalidSignInStep {
    return new InvalidSignInStep(String(value))
  }

}
