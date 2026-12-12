import { Worker }                    from '@newt-js/core'
// --------------------------------------------------------
import type { User_AccessGranted }   from '../../user'
import type { UserEmailLink_Deps }   from '../user-email-link.deps'
import type { UserEmailLink_Module } from '../user-email-link.module'

export class UserEmailLink_SendAccessEmail_On_User_AccessGranted extends Worker<UserEmailLink_Module, UserEmailLink_Deps> {

  event(deps: UserEmailLink_Deps) {
    return deps.user.events.accessGranted
  }

  run(links: UserEmailLink_Module, { id }: User_AccessGranted['data']) {
    return links.sendAccessEmail(id.value)
  }

}
