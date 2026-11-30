import { runtimeScope } from '../../scope/runtime-scope/runtime-scope'

export const workerScope = runtimeScope<true>('worker')
