import type { User_Deps }   from './user.deps'
import type { User_Module } from './user.module'

export function registerUserWorkers(
  users: User_Module,
  deps: User_Deps,
): void {
  users.on(
    deps.userSignUp.events.created,
    'signUp',
    created => [created.id],
  )
}
