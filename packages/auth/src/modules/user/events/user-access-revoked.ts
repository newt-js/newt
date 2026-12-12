import { DomainEvent } from '@newt-js/core'
import { z }           from 'zod'
// --------------------------------------------------------
import { UserFields }  from '../user.fields'

/** Whose access was taken away, from what, and when: ids only, as who was given it. */
const UserAccessRevokedSchema = z.object({
  id: UserFields.shape.id,
  applicationId: UserFields.shape.applicationId,
  revokedAt: z.string(),
})

export class User_AccessRevoked extends DomainEvent<typeof UserAccessRevokedSchema> {

  static readonly eventName = 'user.accessRevoked'
  static readonly schema = UserAccessRevokedSchema

}
