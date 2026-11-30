import { ConflictError } from '@newt-js/core'

/** No admin takes its own access away: so auth always has one. */
export class OwnAccess extends ConflictError {

  readonly code = 'user.own_access'

  constructor() {
    super('You cannot revoke your own access')
  }

}
