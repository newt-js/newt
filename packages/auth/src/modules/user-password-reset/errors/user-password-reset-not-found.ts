import { NotFoundError } from '@newt-js/core'

export class UserPasswordResetNotFound extends NotFoundError {

  readonly code = 'userPasswordReset.not_found'

  constructor() {
    super('There is no such user password reset')
  }

}
