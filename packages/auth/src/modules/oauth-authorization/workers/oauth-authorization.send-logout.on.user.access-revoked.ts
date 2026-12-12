import { Worker }                         from '@newt-js/core'
// --------------------------------------------------------
import type { User_AccessRevoked }        from '../../user'
import type { OauthAuthorization_Deps }   from '../oauth-authorization.deps'
import type { OauthAuthorization_Module } from '../oauth-authorization.module'

export class OauthAuthorization_SendLogout_On_User_AccessRevoked extends Worker<OauthAuthorization_Module, OauthAuthorization_Deps> {

  event(deps: OauthAuthorization_Deps) {
    return deps.user.events.accessRevoked
  }

  run(authorizations: OauthAuthorization_Module, { id, revokedAt }: User_AccessRevoked['data']) {
    return authorizations.sendLogout({ userId: id.value, signedInUntil: revokedAt })
  }

}
