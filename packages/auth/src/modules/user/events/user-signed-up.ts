import { DomainEvent }        from '@newt-js/core'
// --------------------------------------------------------
import { UserSignedUpSchema } from '../user.schema'

/** Someone new signed up to an application: it has no password yet. */
export class User_SignedUp extends DomainEvent<typeof UserSignedUpSchema> {

  static readonly eventName = 'user.signedUp'
  static readonly schema = UserSignedUpSchema

}
