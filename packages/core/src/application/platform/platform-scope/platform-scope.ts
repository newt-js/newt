import { AsyncLocalStorage } from 'node:async_hooks'
// --------------------------------------------------------
import { runtimeScope }      from '../../../domain/scope/runtime-scope/runtime-scope'
import type { Platform }     from '../platform/platform'

export const platformScope = runtimeScope<Platform>('platform')

/** Runs a function outside the stores of its caller, and gives back what it returns. */
export const detached = AsyncLocalStorage.snapshot()
