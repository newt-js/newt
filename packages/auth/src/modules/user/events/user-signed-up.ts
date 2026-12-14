import { DomainEvent } from '@newt-js/core'
import { z }           from 'zod'
// --------------------------------------------------------
import { UserFields }  from '../user.fields'

/** Who signed up, and to what: ids only, as who was given access. */
const UserSignedUpSchema = z.object({
  id: UserFields.shape.id,
  applicationId: UserFields.shape.applicationId,
})

/** Someone new signed up to an application: it has no password yet. */
export class User_SignedUp extends DomainEvent<typeof UserSignedUpSchema> {

  static readonly eventName = 'user.signedUp'
  static readonly schema = UserSignedUpSchema

}
