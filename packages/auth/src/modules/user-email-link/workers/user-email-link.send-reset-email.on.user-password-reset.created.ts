import { Worker }                         from '@newt-js/core'
// --------------------------------------------------------
import type { UserPasswordReset_Created } from '../../user-password-reset'
import type { UserEmailLink_Deps }        from '../user-email-link.deps'
import type { UserEmailLink_Module }      from '../user-email-link.module'

export class UserEmailLink_SendResetEmail_On_UserPasswordReset_Created extends Worker<UserEmailLink_Module, UserEmailLink_Deps> {

  event(deps: UserEmailLink_Deps) {
    return deps.userPasswordReset.events.created
  }

  run(links: UserEmailLink_Module, { id }: UserPasswordReset_Created['data']) {
    return links.sendResetEmail(id.value)
  }

}
