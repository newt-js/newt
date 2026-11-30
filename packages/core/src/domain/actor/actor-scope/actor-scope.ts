import { runtimeScope } from '../../scope/runtime-scope/runtime-scope'
import type { Actor }   from '../actor'

export const actorScope = runtimeScope<Actor>('actor')
