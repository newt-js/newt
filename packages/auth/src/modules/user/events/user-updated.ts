import { DomainEvent } from '@newt-js/core'
// --------------------------------------------------------
import { UserSchema }  from '../user.schema'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class User_Updated extends DomainEvent<typeof UserSchema> {

  static readonly eventName = 'user.updated'
  static readonly schema = UserSchema

}
