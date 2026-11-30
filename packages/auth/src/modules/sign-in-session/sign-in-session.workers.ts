import type { SignInSession_Deps }   from './sign-in-session.deps'
import type { SignInSession_Module } from './sign-in-session.module'

export function registerSignInSessionWorkers(
  signInSessions: SignInSession_Module,
  deps: SignInSession_Deps,
): void {
  signInSessions.on(
    deps.userCredential.events.updated,
    'endOf',
    ({ userId, updatedAt }) => [{ userId, openedUntil: updatedAt }],
  )
  signInSessions.on(
    deps.user.events.accessRevoked,
    'endOf',
    ({ id, revokedAt }) => [{ userId: id, openedUntil: revokedAt }],
  )
}
