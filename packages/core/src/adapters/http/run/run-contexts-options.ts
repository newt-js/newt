import { BoundedContext }    from '../../../application/context/bounded-context/bounded-context'
import { Platform }          from '../../../application/platform/platform/platform'
import { HttpRouter }        from '../router/http-router/http-router'
import type { ServeOptions } from '../serve/serve-options'
import type { Site }         from './site'

export type RunContextsOptions = {
  signals?: boolean
  stopTimeoutMs?: number
  serve?: Omit<ServeOptions, 'routers'>
  platformWithoutContexts?: Platform
}

export type ContextToRun = {
  context: Pick<BoundedContext, 'name' | 'base' | 'start' | 'stopWorker' | 'close'>
  /** Its API: its prefix is where the site says. */
  router?: HttpRouter
  /** Its pages, painted on the server: a router whose prefix is where the site has its app. */
  pages?: HttpRouter
  /** Where it answers; without one, at /<context> and /<context>/api, at any host. */
  site?: Site
}

export type RunningContexts = {
  server?: Bun.Server<undefined>
  /** One of its contexts, by its name: its tests read what it sent or stored. */
  context(name: string): ContextToRun['context']
  stop(): Promise<void>
}
