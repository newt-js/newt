import { runtimeScope } from '../scope/runtime-scope/runtime-scope'

export interface Actor {
  userId: string
}

/** Whoever the work in progress runs as. */
export const actorScope = runtimeScope<Actor>('actor')
