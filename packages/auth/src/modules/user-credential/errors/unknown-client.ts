import { UnauthorizedError } from '@newt-js/core'

/** No client of the application at that host, or not its secret: the same error for both. */
export class UnknownClient extends UnauthorizedError {

  readonly code = 'userCredential.unknown_client'

  constructor() {
    super('A client of this application is needed, with its secret')
  }

}
