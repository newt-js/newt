import { runtimeScope }     from '../../scope/runtime-scope/runtime-scope'
import type { ReactionRun } from '../reaction-run'

export const reactionScope = runtimeScope<ReactionRun>('reaction')
