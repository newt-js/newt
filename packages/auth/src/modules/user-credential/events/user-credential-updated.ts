import { DomainEvent }                from '@newt-js/core'
// --------------------------------------------------------
import { UserCredentialPublicSchema } from '../user-credential.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class UserCredential_Updated extends DomainEvent<typeof UserCredentialPublicSchema> {

  static readonly eventName = 'userCredential.updated'
  static readonly schema = UserCredentialPublicSchema

}
