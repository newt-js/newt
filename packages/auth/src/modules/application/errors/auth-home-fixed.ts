import { ConflictError } from '@newt-js/core'

/** The home of auth's own application is its console, at its own address. */
export class AuthHomeFixed extends ConflictError {

  readonly code = 'application.auth_home_fixed'

  constructor() {
    super('The home of auth\'s own application is its console')
  }

}
