import type { OauthAuthorization_Deps }   from './oauth-authorization.deps'
import type { OauthAuthorization_Module } from './oauth-authorization.module'

export function registerOauthAuthorizationWorkers(
  oauthAuthorizations: OauthAuthorization_Module,
  deps: OauthAuthorization_Deps,
): void {
  oauthAuthorizations.on(
    deps.user.events.accessRevoked,
    'sendLogout',
    ({ id, revokedAt }) => [{ userId: id, signedInUntil: revokedAt }],
  )
  oauthAuthorizations.on(
    deps.userCredential.events.updated,
    'sendLogout',
    ({ userId, updatedAt }) => [{ userId, signedInUntil: updatedAt }],
  )
}
