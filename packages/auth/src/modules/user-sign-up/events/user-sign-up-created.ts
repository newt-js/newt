import { DomainEvent }             from '@newt-js/core'
// --------------------------------------------------------
import { UserSignUpCreatedSchema } from '../user-sign-up.schema'

export class UserSignUp_Created extends DomainEvent<typeof UserSignUpCreatedSchema> {

  static readonly eventName = 'userSignUp.created'
  static readonly schema = UserSignUpCreatedSchema

}
