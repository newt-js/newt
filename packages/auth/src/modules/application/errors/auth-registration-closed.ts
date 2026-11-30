import { ConflictError } from '@newt-js/core'

/** auth's own application is always closed: whoever signed up to it would be an admin of every application. */
export class AuthRegistrationClosed extends ConflictError {

  readonly code = 'application.auth_registration_closed'

  constructor() {
    super('auth\'s own application is always closed: only its admins let others in')
  }

}
