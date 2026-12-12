import { Worker }                    from '@newt-js/core'
// --------------------------------------------------------
import type { User_AccessRevoked }   from '../../user'
import type { SignInSession_Deps }   from '../sign-in-session.deps'
import type { SignInSession_Module } from '../sign-in-session.module'

export class SignInSession_EndOf_On_User_AccessRevoked extends Worker<SignInSession_Module, SignInSession_Deps> {

  event(deps: SignInSession_Deps) {
    return deps.user.events.accessRevoked
  }

  run(sessions: SignInSession_Module, { id, revokedAt }: User_AccessRevoked['data']) {
    return sessions.endOf({ userId: id.value, openedUntil: revokedAt })
  }

}
