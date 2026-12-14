import { DomainEvent }                from '@newt-js/core'
// --------------------------------------------------------
import { UserCredentialPublicFields } from '../user-credential.fields'

export class UserCredential_Deleted extends DomainEvent<typeof UserCredentialPublicFields> {

  static readonly eventName = 'userCredential.deleted'
  static readonly schema = UserCredentialPublicFields

}
