import { DomainEvent } from '@newt-js/core'
// --------------------------------------------------------
import { UserFields }  from '../user.fields'

/** Any change of it, whatever it was: who wants to know of every change listens to this one. */
export class User_Updated extends DomainEvent<typeof UserFields> {

  static readonly eventName = 'user.updated'
  static readonly schema = UserFields

}
