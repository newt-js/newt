import { defineEvent }                    from '@newt-js/core'
// --------------------------------------------------------
import { UserPasswordResetCreatedSchema } from '../user-password-reset.schema'

export const UserPasswordReset_Created = defineEvent(
  'userPasswordReset.created',
  UserPasswordResetCreatedSchema,
)
