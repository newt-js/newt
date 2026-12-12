import { DomainEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { SignInSessionPublicFields } from '../sign-in-session.fields'

export class SignInSession_Created extends DomainEvent<typeof SignInSessionPublicFields> {

  static readonly eventName = 'signInSession.created'
  static readonly schema = SignInSessionPublicFields

}
