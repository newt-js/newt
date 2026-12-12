import { DomainEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { SignInSessionPublicSchema } from '../sign-in-session.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class SignInSession_Updated extends DomainEvent<typeof SignInSessionPublicSchema> {

  static readonly eventName = 'signInSession.updated'
  static readonly schema = SignInSessionPublicSchema

}
