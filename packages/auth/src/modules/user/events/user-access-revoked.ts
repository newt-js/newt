import { DomainEvent }             from '@newt-js/core'
// --------------------------------------------------------
import { UserAccessRevokedSchema } from '../user.schema'

export class User_AccessRevoked extends DomainEvent<typeof UserAccessRevokedSchema> {

  static readonly eventName = 'user.accessRevoked'
  static readonly schema = UserAccessRevokedSchema

}
