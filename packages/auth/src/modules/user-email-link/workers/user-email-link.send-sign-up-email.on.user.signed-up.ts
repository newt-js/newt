import { Worker }                    from '@newt-js/core'
// --------------------------------------------------------
import type { User_SignedUp }        from '../../user'
import type { UserEmailLink_Deps }   from '../user-email-link.deps'
import type { UserEmailLink_Module } from '../user-email-link.module'

export class UserEmailLink_SendSignUpEmail_On_User_SignedUp extends Worker<UserEmailLink_Module, UserEmailLink_Deps> {

  event(deps: UserEmailLink_Deps) {
    return deps.user.events.signedUp
  }

  run(links: UserEmailLink_Module, { id }: User_SignedUp['data']) {
    return links.sendSignUpEmail(id.value)
  }

}
