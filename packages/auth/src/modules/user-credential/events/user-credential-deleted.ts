import { DomainEvent }                from '@newt-js/core'
// --------------------------------------------------------
import { UserCredentialPublicSchema } from '../user-credential.schema'

export class UserCredential_Deleted extends DomainEvent<typeof UserCredentialPublicSchema> {

  static readonly eventName = 'userCredential.deleted'
  static readonly schema = UserCredentialPublicSchema

}
