import { BoundedContext }    from '../../application/context/bounded-context/bounded-context'
import { envNameOf }         from '../../application/data/data'
import type { Site }         from '../../application/http/router/route-options'
import { log }               from '../../application/platform/log/log'
import { platformScope }     from '../../application/platform/platform-scope/platform-scope'
import { Platform }          from '../../application/platform/platform/platform'
import { ABORTED_GRACE_MS }  from '../../application/runtime/worker/worker'
import { settlesWithin }     from '../../application/runtime/worker/worker'
import type { ServeOptions } from './serve'
import type { ServedSite }   from './serve'
import { prefixOf }          from './serve'
import { serveContexts }     from './serve'

/** How contexts run: on signals or not, how long their stop may take, served or not, and on what with none. */
export type RunContextsOptions = {
  signals?: boolean
  stopTimeoutMs?: number
  serve?: Omit<ServeOptions, 'routers'>
  platformWithoutContexts?: Platform
}

/** A context to run: its base says where it answers, its router, its pages, its apps and its files. */
export type ContextToRun = Pick<BoundedContext, 'name' | 'base' | 'start' | 'stopWorker' | 'close'>

/** Contexts that run: their server, when served, each of them by its name, and their stop. */
export type RunningContexts = {
  server?: Bun.Server<undefined>
  /** One of its contexts, by its name: its tests read what it sent or stored. */
  context(name: string): ContextToRun
  stop(): Promise<void>
}

const SIGNALS = ['SIGINT', 'SIGTERM'] as const
const STOP_TIMEOUT_MS = 8_000
const CLOSE_TIMEOUT_MS = 10_000

/** The one platform every context runs on. */
function platformOf(contexts: readonly ContextToRun[]): Platform {
  const platforms = new Set(contexts.map(context => context.base.platform))
  if (platforms.size > 1) {
    throw new Error(`The contexts ${contexts.map(context => context.name).join(', ')} are not of one platform: give every one of them the same (ContextBaseOptions.platform)`)
  }
  const [platform] = platforms
  if (!platform) {
    throw new Error('No context was given: a platform is the one of the contexts it runs')
  }
  return platform
}

/**
 * Runs contexts on their platform: starts them, serves them on one server when told, and stops them on SIGINT or
 * SIGTERM: the server first, then their workers, then each closes, the last one first. A step that fails keeps none
 * after it from running.
 */
export function runContexts(contexts: ContextToRun[], options: RunContextsOptions = {}): RunningContexts {
  const withoutContexts = options.platformWithoutContexts
  const platform = contexts.length === 0 && withoutContexts ? withoutContexts : platformOf(contexts)
  if (withoutContexts && withoutContexts !== platform) {
    throw new Error(`platformWithoutContexts is not the platform of ${contexts.map(context => context.name).join(', ')}: give them the same, or none`)
  }
  // Its site's app path takes its pages, or an app or files: what each serves is where it says.
  const served = new Map(contexts.map(context => [context.name, servedOf(context)]))
  for (const context of contexts) {
    const { site, pages } = context.base
    const atSite = served.get(context.name)!.find(each => each.prefix === site.app)
    if (pages && atSite) {
      throw new Error(`${context.name} has both pages and ${'app' in atSite ? 'an app' : 'files'} at its site's app path: it takes one`)
    }
    if (pages && pages.prefix !== site.app) {
      throw new Error(`${context.name}'s pages are at ${pages.prefix || '/'}: its site has its app at ${site.app || '/'}`)
    }
  }
  let server: Bun.Server<undefined> | undefined
  if (options.serve) {
    server = serveContexts({ ...options.serve, health: options.serve.health ?? true }, sitesOf(contexts, served))
  }
  for (const context of contexts) {
    context.start()
  }

  const stopTimeoutMs = options.stopTimeoutMs ?? STOP_TIMEOUT_MS
  let stopped: Promise<void> | null = null
  const onSignal = () => {
    const drainMs = options.serve?.drainMs ?? 0
    setTimeout(() => platformScope.run(platform, () => {
      log.error('[runContexts] the stop outlived its deadlines: the process ends without it')
      process.exit(1)
    }), drainMs + 2 * stopTimeoutMs + ABORTED_GRACE_MS + CLOSE_TIMEOUT_MS)
    void running.stop().then(() => 0, () => 1).then(code => process.exit(code))
  }
  const running: RunningContexts = {
    ...(server ? { server } : {}),
    context: name => {
      const found = contexts.find(context => context.name === name)
      if (!found) throw new Error(`No context named ${name} is running`)
      return found
    },
    stop: () => stopped ??= platformScope.run(platform, async () => {
      if (options.signals !== false) {
        for (const signal of SIGNALS) {
          process.off(signal, onSignal)
        }
      }
      const failures: unknown[] = []
      const step = async (what: string, run: () => Promise<unknown>) => {
        try {
          await run()
        } catch (error) {
          failures.push(error)
          log.error(`[runContexts] ${what} failed, the stop goes on`, { error })
        }
      }
      if (server) {
        await step('stopping the server', async () => {
          const stopping = server.stop()
          await (await settlesWithin(stopping, (options.serve?.drainMs ?? 0) + stopTimeoutMs) ? stopping : server.stop(true))
        })
      }
      await Promise.all(contexts.map(context => step(`stopping ${context.name}'s worker`, () => context.stopWorker(stopTimeoutMs))))
      for (const context of contexts.toReversed()) {
        await step(`closing ${context.name}`, () => context.close())
      }
      if (failures.length > 0) {
        throw new AggregateError(failures, `${failures.length} step(s) of the stop failed`)
      }
    }),
  }
  if (options.signals !== false) {
    for (const signal of SIGNALS) {
      process.on(signal, onSignal)
    }
  }
  return running
}

/**
 * Where a context answers, by what is given, then by `.env`, `<CONTEXT>_HOST`, `<CONTEXT>_APP` and `<CONTEXT>_API`,
 * and else at /<context> and /<context>/api, at any host. At a host of its own, its app is at the root unless it says.
 */
export function siteOf(context: string, given: Partial<Site> = {}): Site {
  const env = envNameOf(context)
  const host = given.host ?? (Bun.env[`${env}_HOST`] || undefined)
  const app = given.app ?? (Bun.env[`${env}_APP`] || (host ? '/' : `/${context}`))
  const api = given.api ?? (Bun.env[`${env}_API`] || `/${context}/api`)
  return {
    ...(host ? { host: host.toLowerCase() } : {}),
    ...(given.subdomains ? { subdomains: true } : {}),
    app: prefixOf(app, `${env}_APP`),
    api: prefixOf(api, `${env}_API`),
  }
}

/** The parent of a host, as serve reads it: what follows its first dot, or itself with none. */
const parentOf = (host: string) => host.slice(host.indexOf('.') + 1)

/** What a context serves as it is, its apps and its files, each at its full prefix: its site's app path and its own path. */
type Served = { what: string, prefix: string } & ({ app: string } | { folder: string })

/** A path of an app or files: `/`, or segments of letters, digits, `-`, `_`, `~` and `.`, each written as it is asked for, never `.` or `..`. */
const SERVED_PATH = /^\/$|^(\/(?!\.\.?(?:\/|$))[A-Za-z0-9\-_~.]+)+\/?$/

function servedOf({ name, base }: ContextToRun): Served[] {
  const at = (path: string, kind: string) => {
    if (!SERVED_PATH.test(path)) {
      throw new Error(`${name}'s ${kind} path is ${path}: write / or its segments, each of letters, digits, -, _, ~ or . and never . or .., as /spa or /help/guides`)
    }
    return base.site.app + prefixOf(path, `${name}'s ${kind} path`)
  }
  return [
    ...base.apps.map(({ path, app }) => ({ what: `app at ${path}`, prefix: at(path, 'app'), app })),
    ...base.files.map(({ path, folder }) => ({ what: `files at ${path}`, prefix: at(path, 'files'), folder })),
  ]
}

/**
 * Where serve answers each context. Two that answer at one path of one host stop it before anything starts, be they
 * its API, its pages, an app or files, of one context or of two; one under the other is fine, as the longer path answers first.
 */
function sitesOf(contexts: ContextToRun[], served: Map<string, Served[]>): ServedSite[] {
  const taken: { host: string, prefix: string, context: string, what: string }[] = []
  // A request at a host is for the sites at it and at every subdomain of its parent, as serve finds them: those meet.
  const meet = (one: string, other: string) => one === other
    || (one.startsWith('*.') && !other.startsWith('*.') && other !== '' && one === `*.${parentOf(other)}`)
    || (other.startsWith('*.') && !one.startsWith('*.') && one !== '' && other === `*.${parentOf(one)}`)
  return contexts.map(context => {
    const { site, router, pages } = context.base
    const mine = served.get(context.name)!
    const hosts = site.host ? (site.subdomains ? [site.host, `*.${site.host}`] : [site.host]) : []
    const paths = [...pages ? [{ what: 'pages', prefix: site.app }] : [], ...mine, { what: 'API', prefix: site.api }]
    for (const host of hosts.length > 0 ? hosts : ['']) {
      for (const { what, prefix } of paths) {
        const at = (where: string) => `${where}${prefix || '/'}`
        const owner = taken.find(each => each.prefix === prefix && meet(each.host, host) && !(each.host !== host && each.context === context.name && each.what === what))
        if (owner) {
          const where = owner.host === host ? at(host) : `${at(owner.host)} and ${at(host)}`
          throw new Error(owner.context === context.name ? `${owner.context}'s ${owner.what} and its ${what} both answer at ${where}` : `${owner.context} and ${context.name} both answer at ${where}`)
        }
        taken.push({ host, prefix, context: context.name, what })
      }
    }
    return {
      name: context.name, hosts, app: site.app, api: site.api, router,
      apps: mine.flatMap(each => 'app' in each ? [{ prefix: each.prefix, app: each.app }] : []),
      files: mine.flatMap(each => 'folder' in each ? [{ prefix: each.prefix, folder: each.folder }] : []),
      ...pages ? { pages } : {},
    }
  })
}
