import { ForbiddenError } from '@newt-js/core'

/** An admin took its access away: only an admin gives it back. */
export class UserHasNoAccess extends ForbiddenError {

  readonly code = 'user.has_no_access'

  constructor() {
    super('This user has no access any more')
  }

}
