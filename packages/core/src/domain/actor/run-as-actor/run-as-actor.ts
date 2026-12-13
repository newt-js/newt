import type { Actor } from '../actor'
import { actorScope } from '../actor'

export function runAsActor<T>(actor: Actor, fn: () => T): T {
  return actorScope.run(actor, fn)
}
