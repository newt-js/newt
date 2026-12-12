import { Worker }                     from '@newt-js/core'
// --------------------------------------------------------
import type { User_AccessRevoked }    from '../../user'
import type { UserCredential_Deps }   from '../user-credential.deps'
import type { UserCredential_Module } from '../user-credential.module'

export class UserCredential_Delete_On_User_AccessRevoked extends Worker<UserCredential_Module, UserCredential_Deps> {

  event(deps: UserCredential_Deps) {
    return deps.user.events.accessRevoked
  }

  run(credentials: UserCredential_Module, { id, revokedAt }: User_AccessRevoked['data']) {
    return credentials.delete({ userId: id.value, setUntil: revokedAt })
  }

}
