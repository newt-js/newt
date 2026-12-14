import { DomainEvent }         from '@newt-js/core'
// --------------------------------------------------------
import { SignInAttemptFields } from '../sign-in-attempt.fields'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class SignInAttempt_Updated extends DomainEvent<typeof SignInAttemptFields> {

  static readonly eventName = 'signInAttempt.updated'
  static readonly schema = SignInAttemptFields

}
