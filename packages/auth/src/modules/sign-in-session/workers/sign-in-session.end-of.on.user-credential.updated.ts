import { Worker }                      from '@newt-js/core'
// --------------------------------------------------------
import type { UserCredential_Updated } from '../../user-credential'
import type { SignInSession_Deps }     from '../sign-in-session.deps'
import type { SignInSession_Module }   from '../sign-in-session.module'

export class SignInSession_EndOf_On_UserCredential_Updated extends Worker<SignInSession_Module, SignInSession_Deps> {

  event(deps: SignInSession_Deps) {
    return deps.userCredential.events.updated
  }

  run(sessions: SignInSession_Module, { userId, updatedAt }: UserCredential_Updated['data']) {
    return sessions.endOf({ userId: userId.value, openedUntil: updatedAt })
  }

}
