import { DomainEvent }                from '@newt-js/core'
// --------------------------------------------------------
import { UserCredentialPublicSchema } from '../user-credential.schema'

export class UserCredential_Created extends DomainEvent<typeof UserCredentialPublicSchema> {

  static readonly eventName = 'userCredential.created'
  static readonly schema = UserCredentialPublicSchema

}
