import { BoundedContext }    from '../../../application/context/bounded-context/bounded-context'
import { Platform }          from '../../../application/platform/platform/platform'
import type { ServeOptions } from '../serve/serve-options'

export type RunContextsOptions = {
  signals?: boolean
  stopTimeoutMs?: number
  serve?: Omit<ServeOptions, 'routers'>
  platformWithoutContexts?: Platform
}

/** A context to run: its base says where it answers, its router and its app. */
export type ContextToRun = Pick<BoundedContext, 'name' | 'base' | 'start' | 'stopWorker' | 'close'>

export type RunningContexts = {
  server?: Bun.Server<undefined>
  /** One of its contexts, by its name: its tests read what it sent or stored. */
  context(name: string): ContextToRun
  stop(): Promise<void>
}
