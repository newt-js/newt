import { DomainEvent }             from '@newt-js/core'
import { z }                       from 'zod'
// --------------------------------------------------------
import { UserPasswordResetFields } from '../user-password-reset.fields'

/** What is told of a reset: its id alone, its email is read from it. */
const UserPasswordResetCreatedSchema = z.object({
  id: UserPasswordResetFields.shape.id,
})

export class UserPasswordReset_Created extends DomainEvent<typeof UserPasswordResetCreatedSchema> {

  static readonly eventName = 'userPasswordReset.created'
  static readonly schema = UserPasswordResetCreatedSchema

}
