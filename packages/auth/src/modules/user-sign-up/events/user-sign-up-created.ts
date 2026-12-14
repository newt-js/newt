import { DomainEvent }      from '@newt-js/core'
import { z }                from 'zod'
// --------------------------------------------------------
import { UserSignUpFields } from '../user-sign-up.fields'

/** What is told of a sign-up: its id alone, its name and its email are read from it. */
const UserSignUpCreatedSchema = z.object({
  id: UserSignUpFields.shape.id,
})

export class UserSignUp_Created extends DomainEvent<typeof UserSignUpCreatedSchema> {

  static readonly eventName = 'userSignUp.created'
  static readonly schema = UserSignUpCreatedSchema

}
