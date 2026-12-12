import { DomainEvent }             from '@newt-js/core'
// --------------------------------------------------------
import { UserAccessGrantedSchema } from '../user.schema'

export class User_AccessGranted extends DomainEvent<typeof UserAccessGrantedSchema> {

  static readonly eventName = 'user.accessGranted'
  static readonly schema = UserAccessGrantedSchema

}
