import type { Actor } from '../actor'
import { actorScope } from '../actor'

export function findCurrentActor(): Actor | undefined {
  return actorScope.get()
}
