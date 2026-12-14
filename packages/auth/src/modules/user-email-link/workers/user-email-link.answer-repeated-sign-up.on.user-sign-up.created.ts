import { Worker }                    from '@newt-js/core'
// --------------------------------------------------------
import type { UserSignUp_Created }   from '../../user-sign-up'
import type { UserEmailLink_Deps }   from '../user-email-link.deps'
import type { UserEmailLink_Module } from '../user-email-link.module'

export class UserEmailLink_AnswerRepeatedSignUp_On_UserSignUp_Created extends Worker<UserEmailLink_Module, UserEmailLink_Deps> {

  event(deps: UserEmailLink_Deps) {
    return deps.userSignUp.events.created
  }

  run(links: UserEmailLink_Module, { id }: UserSignUp_Created['data']) {
    return links.answerRepeatedSignUp(id.value)
  }

}
