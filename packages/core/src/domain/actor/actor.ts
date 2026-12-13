import { UnauthorizedError } from '../errors/errors'
import { runtimeScope }      from '../scope/scope'

export interface Actor {
  userId: string
}

/** Whoever the work in progress runs as. */
export const actorScope = runtimeScope<Actor>('actor')

export class NoActor extends UnauthorizedError {
  readonly code = 'not_signed_in'
  constructor() {
    super('Sign in to continue')
  }
}

export function currentActor(): Actor {
  const actor = actorScope.get()
  if (actor === undefined) {
    throw new NoActor()
  }
  return actor
}

export function findCurrentActor(): Actor | undefined {
  return actorScope.get()
}

export function runAsActor<T>(actor: Actor, fn: () => T): T {
  return actorScope.run(actor, fn)
}
