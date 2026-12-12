import { DomainEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { SignInSessionPublicFields } from '../sign-in-session.fields'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class SignInSession_Updated extends DomainEvent<typeof SignInSessionPublicFields> {

  static readonly eventName = 'signInSession.updated'
  static readonly schema = SignInSessionPublicFields

}
