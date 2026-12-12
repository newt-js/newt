import { DomainEvent }               from '@newt-js/core'
// --------------------------------------------------------
import { SignInSessionPublicSchema } from '../sign-in-session.schema'

export class SignInSession_Created extends DomainEvent<typeof SignInSessionPublicSchema> {

  static readonly eventName = 'signInSession.created'
  static readonly schema = SignInSessionPublicSchema

}
