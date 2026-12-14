import { DomainEvent } from '@newt-js/core'
import { z }           from 'zod'
// --------------------------------------------------------
import { UserFields }  from '../user.fields'

/** Who was given access, and to what: ids only, the email is read from the user. */
const UserAccessGrantedSchema = z.object({
  id: UserFields.shape.id,
  applicationId: UserFields.shape.applicationId,
})

export class User_AccessGranted extends DomainEvent<typeof UserAccessGrantedSchema> {

  static readonly eventName = 'user.accessGranted'
  static readonly schema = UserAccessGrantedSchema

}
