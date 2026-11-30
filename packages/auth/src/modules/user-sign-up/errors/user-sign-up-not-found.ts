import { NotFoundError } from '@newt-js/core'

export class UserSignUpNotFound extends NotFoundError {

  readonly code = 'userSignUp.not_found'

  constructor() {
    super('There is no such user sign up')
  }

}
