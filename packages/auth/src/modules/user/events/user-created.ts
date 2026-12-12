import { DomainEvent } from '@newt-js/core'
// --------------------------------------------------------
import { UserFields }  from '../user.fields'

export class User_Created extends DomainEvent<typeof UserFields> {

  static readonly eventName = 'user.created'
  static readonly schema = UserFields

}
