import { ForbiddenError } from '@newt-js/core'

/** Only whom an admin gives access gets in to this application. */
export class SignUpClosed extends ForbiddenError {

  readonly code = 'userSignUp.sign_up_closed'

  constructor() {
    super('This application is closed to sign-ups')
  }

}
