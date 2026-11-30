import { ValidationError } from '@newt-js/core'

/** An entrance goes on only to the sign-in of its own application, so it sends no one elsewhere. */
export class InvalidReturnTo extends ValidationError {

  readonly code = 'userCredential.invalid_return_to'

  constructor() {
    super('It can only go on to this application, to sign in')
  }

}
