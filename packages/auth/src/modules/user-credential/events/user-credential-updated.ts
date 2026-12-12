import { DomainEvent }                from '@newt-js/core'
// --------------------------------------------------------
import { UserCredentialPublicFields } from '../user-credential.fields'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class UserCredential_Updated extends DomainEvent<typeof UserCredentialPublicFields> {

  static readonly eventName = 'userCredential.updated'
  static readonly schema = UserCredentialPublicFields

}
