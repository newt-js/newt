import { DomainEvent }                    from '@newt-js/core'
// --------------------------------------------------------
import { UserPasswordResetCreatedSchema } from '../user-password-reset.schema'

export class UserPasswordReset_Created extends DomainEvent<typeof UserPasswordResetCreatedSchema> {

  static readonly eventName = 'userPasswordReset.created'
  static readonly schema = UserPasswordResetCreatedSchema

}
