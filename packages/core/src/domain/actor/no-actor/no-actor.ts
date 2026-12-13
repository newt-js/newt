import { UnauthorizedError } from '../../errors/errors'

export class NoActor extends UnauthorizedError {
  readonly code = 'not_signed_in'
  constructor() {
    super('Sign in to continue')
  }
}
