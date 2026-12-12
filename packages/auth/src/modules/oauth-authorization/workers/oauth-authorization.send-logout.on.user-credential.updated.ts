import { Worker }                         from '@newt-js/core'
// --------------------------------------------------------
import type { UserCredential_Updated }    from '../../user-credential'
import type { OauthAuthorization_Deps }   from '../oauth-authorization.deps'
import type { OauthAuthorization_Module } from '../oauth-authorization.module'

export class OauthAuthorization_SendLogout_On_UserCredential_Updated extends Worker<OauthAuthorization_Module, OauthAuthorization_Deps> {

  event(deps: OauthAuthorization_Deps) {
    return deps.userCredential.events.updated
  }

  run(authorizations: OauthAuthorization_Module, { userId, updatedAt }: UserCredential_Updated['data']) {
    return authorizations.sendLogout({ userId: userId.value, signedInUntil: updatedAt })
  }

}
