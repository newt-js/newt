import { defineEvent }             from '@newt-js/core'
// --------------------------------------------------------
import { UserSignUpCreatedSchema } from '../user-sign-up.schema'

export const UserSignUp_Created = defineEvent(
  'userSignUp.created',
  UserSignUpCreatedSchema,
)
