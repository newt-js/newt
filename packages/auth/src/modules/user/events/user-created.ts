import { DomainEvent } from '@newt-js/core'
// --------------------------------------------------------
import { UserSchema }  from '../user.schema'

export class User_Created extends DomainEvent<typeof UserSchema> {

  static readonly eventName = 'user.created'
  static readonly schema = UserSchema

}
