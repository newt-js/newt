import { DomainEvent }         from '@newt-js/core'
// --------------------------------------------------------
import { SignInAttemptSchema } from '../sign-in-attempt.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class SignInAttempt_Updated extends DomainEvent<typeof SignInAttemptSchema> {

  static readonly eventName = 'signInAttempt.updated'
  static readonly schema = SignInAttemptSchema

}
