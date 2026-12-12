import { DomainEvent }                from '@newt-js/core'
// --------------------------------------------------------
import { UserCredentialPublicFields } from '../user-credential.fields'

export class UserCredential_Created extends DomainEvent<typeof UserCredentialPublicFields> {

  static readonly eventName = 'userCredential.created'
  static readonly schema = UserCredentialPublicFields

}
