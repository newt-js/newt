import type { UserCredential_Deps }   from './user-credential.deps'
import type { UserCredential_Module } from './user-credential.module'

export function registerUserCredentialWorkers(
  credentials: UserCredential_Module,
  deps: UserCredential_Deps,
): void {
  credentials.on(
    deps.user.events.accessRevoked,
    'delete',
    ({ id, revokedAt }) => [{ userId: id, setUntil: revokedAt }],
  )
}
