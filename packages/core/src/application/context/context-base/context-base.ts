import type { Clock }              from '../../../domain/clock/clock'
import { systemClock }             from '../../../domain/clock/clock'
import type { EmailSender }        from '../../../domain/email/email'
import type { ContextStorage }     from '../../../domain/file-storage/files/files'
import { PrivateFiles }            from '../../../domain/file-storage/files/files'
import { PublicFiles }             from '../../../domain/file-storage/files/files'
import type { StorageOptions }     from '../../../domain/file-storage/files/files'
import type { RepositoryDeps }     from '../../../domain/repository/repository/repository'
import type { Transactions }       from '../../../domain/repository/transactions/transactions'
import type { ConflictRetries }    from '../../../domain/use-case/conflict-retries/conflict-retries'
import type { GuardRule }          from '../../../domain/use-case/use-case-runner/use-case-runner'
import { UseCaseRunner }           from '../../../domain/use-case/use-case-runner/use-case-runner'
import type { WriteRule }          from '../../../domain/use-case/use-case-runner/use-case-runner'
import type { DataPlace }          from '../../data/data'
import type { DatabaseAdapter }    from '../../data/data'
import type { EmailAdapter }       from '../../data/data'
import type { FilesAdapter }       from '../../data/data'
import type { Database }           from '../../database/database'
import { DatabaseFlows }           from '../../database/database-flows'
import { DatabaseInbox }           from '../../database/database-inbox'
import { HttpRouter }              from '../../http/router/http-router'
import type { RouteOptions }       from '../../http/router/route-options'
import type { Site }               from '../../http/router/route-options'
import { log }                     from '../../platform/log/log'
import { Platform }                from '../../platform/platform/platform'
import { observedBy }              from '../../platform/platform/platform'
import { RateLimits }              from '../../runtime/rate-limit/rate-limit'
import { Schedules }               from '../../runtime/schedules/schedules/schedules'
import { Worker }                  from '../../runtime/worker/worker'
import type { WorkerOptionsGiven } from '../../runtime/worker/worker'
import { ContextBus }              from '../context-bus/context-bus'
import { jobsChannel }             from '../context-bus/context-bus'

/**
 * An app a context serves, built elsewhere: `app` is the folder it was built into, or the address of its dev server;
 * `path` is where, under its site's app path, `/` for that path itself. A path with no file gets its index.html, and
 * its pages are told where it is and where its context's API is, by `<meta name="newt:app">` and `<meta name="newt:api">`.
 */
export type ContextApp = { path: string, app: string }

/** A folder a context serves as it is, at `path` under its site's app path, `/` for that path itself: a path with no file is a 404. */
export type ContextFiles = { path: string, folder: string }

export type ContextBaseOptions = {
  name: string
  platform: Platform
  database: Database
  clock?: Clock | undefined
  worker?: WorkerOptionsGiven | undefined
  writeRule?: WriteRule | undefined
  guardRule?: GuardRule | undefined
  conflictRetries?: Partial<ConflictRetries> | undefined
  storage?: StorageOptions | undefined
  email?: EmailSender | undefined
  /** Where it answers: its router is at its API, at its host. Without one, at /<name> and /<name>/api, at any host. */
  site?: Site | undefined
  /** Its apps, built elsewhere, each at a path under its site's app path. */
  apps?: ContextApp[] | undefined
  /** Its folders of files, served as they are, each at a path under its site's app path. */
  files?: ContextFiles[] | undefined
  /** The options of all its routes: CORS, public… */
  routes?: RouteOptions | undefined
}

/**
 * What `ContextBase.open` takes: the options of a context, with its data given by its adapters, opened where `place`
 * says.
 */
export type ContextBaseOpenOptions = Omit<ContextBaseOptions, 'database' | 'storage' | 'email'> & {
  /** Its engine, `sqlite()` or `postgres()`, and the folder of its migrations. */
  database: { adapter: DatabaseAdapter, migrations: string }
  /** Where its files are kept, `localFiles()` or `s3Files()`. */
  storage: FilesAdapter
  /** What sends its emails, `smtpEmail()`, if it sends any. */
  email?: EmailAdapter | undefined
  place: DataPlace
}

/** A path as a prefix: without the / at its end, `''` for the root, as `siteOf` gives them. */
const unslashed = (path: string) => path.replace(/\/+$/, '')

/** Where a context answers: the site it is given, its paths as prefixes, or /<name> and /<name>/api at any host. */
function siteOf({ name, site }: Pick<ContextBaseOptions, 'name' | 'site'>): Site {
  return site ? { ...site, app: unslashed(site.app), api: unslashed(site.api) } : { app: `/${name}`, api: `/${name}/api` }
}

/** A context's router, at its site's API: it keeps the answers of its idempotent routes in its database. */
function routerOf(options: Pick<ContextBaseOptions, 'name' | 'site' | 'routes' | 'clock'>, database: Database): HttpRouter {
  const { api, host } = siteOf(options)
  return new HttpRouter({ ...options.routes, prefix: api, ...host ? { host } : {}, database, clock: options.clock ?? systemClock })
}

/** A context's files, under its name: a kind it was not given is found missing when a module first asks for it. */
function storageOf(options: StorageOptions | undefined, context: string): ContextStorage {
  const missing = (kind: string) => new Error(`The context '${context}' was given no ${kind} storage: ContextBaseOptions.storage.${kind}`)
  return {
    get private() {
      if (!options?.private) {
        throw missing('private')
      }
      return new PrivateFiles(options.private, context)
    },
    get public() {
      if (!options?.public) {
        throw missing('public')
      }
      return new PublicFiles(options.public, context)
    },
  }
}

export class ContextBase implements RepositoryDeps {

  readonly name: string
  readonly platform: Platform
  readonly clock: Clock
  readonly database: Database
  readonly transactions: Transactions
  readonly useCaseRunner: UseCaseRunner
  readonly bus: ContextBus
  readonly worker: Worker
  readonly schedules: Schedules
  readonly rateLimits: RateLimits
  readonly storage: ContextStorage
  readonly email: EmailSender
  /** Where it answers: its app under one path, its API under another, at a host of its own or at any. */
  readonly site: Site
  /** Its apps, built elsewhere, each at its path under its site's app path, as it was given them. */
  readonly apps: readonly ContextApp[]
  /** Its folders of files, served as they are, each at its path under its site's app path, as it was given them. */
  readonly files: readonly ContextFiles[]
  /** Its routes, at its site's API: its modules register theirs on it. It keeps the answers of its idempotent routes in its database. */
  readonly router: HttpRouter
  /**
   * Its pages, painted on the server: a router at its site's app path, which `pagesAt` makes once its context is made,
   * as it gives them its modules; none if it has none. Its site's app path takes its pages or an app or files, never two. Set
   * them in its open, before it runs: runContexts reads them once, as it starts.
   */
  pages: HttpRouter | undefined
  private readonly unwatch: () => void

  /** Its router is made from its options unless it is given one: `open` gives the one its files serve from. */
  constructor(options: ContextBaseOptions, router?: HttpRouter) {
    if (options.name.includes(':')) {
      throw new Error(`A context's name has no ':', ${options.name}: its rate limits' keys begin with it and a ':', so another context's could be the same`)
    }
    const clock = this.clock = options.clock ?? systemClock
    this.name = options.name
    this.platform = options.platform
    this.database = options.database
    this.transactions = options.database
    const flows = new DatabaseFlows(options.database, clock, options.name, () => this.told())
    this.useCaseRunner = new UseCaseRunner({
      context: options.name,
      observability: observedBy(this.platform),
      writeRule: options.writeRule,
      guardRule: options.guardRule,
      clock,
      conflictRetries: options.conflictRetries,
      inbox: new DatabaseInbox(options.database, clock),
      flows,
    })
    this.worker = new Worker(this.database.outbox, this.useCaseRunner, this.platform, options.worker, clock)
    flows.serve(this.worker, this.useCaseRunner)
    // New jobs told while it could not hear are taken at once, once it hears again.
    this.unwatch = this.platform.cluster.subscribe(jobsChannel(this.name), () => this.worker.wake(), () => this.worker.wake())
    this.bus = new ContextBus({ name: this.name, database: this.database, worker: this.worker, registry: this.useCaseRunner.registry, platform: this.platform, clock })
    this.schedules = new Schedules(this.database, this.bus, this.useCaseRunner, this.platform, clock)
    this.storage = storageOf(options.storage, options.name)
    this.email = options.email ?? {
      send: async () => {
        throw new Error(`The context '${options.name}' was given nothing to send emails with: ContextBaseOptions.email`)
      },
    }
    this.rateLimits = new RateLimits(this.platform.cluster, options.name, clock)
    this.site = siteOf(options)
    this.apps = options.apps ?? []
    this.files = options.files ?? []
    this.router = router ?? routerOf(options, options.database)
  }

  /**
   * A context's base with its data opened, its database, its files and what sends its emails, where `place` says, and
   * its router, which serves its files when they are kept on disk. Its files or its email cannot open, so the context
   * does not start: the database it opened is closed.
   */
  static async open({ database, storage, email, place, ...options }: ContextBaseOpenOptions): Promise<ContextBase> {
    const opened = await database.adapter.open(options.name, database.migrations, place)
    const router = routerOf(options, opened)
    try {
      const files = await storage.open(options.name, { router, place })
      return new ContextBase({ ...options, database: opened, storage: files, email: await email?.open(options.name, { place }) }, router)
    } catch (error) {
      await opened.close()
      throw error
    }
  }

  /** New jobs: the worker here takes them, and the instances are told. */
  private told(): void {
    this.worker.wake()
    this.platform.cluster.publish(jobsChannel(this.name)).catch((error: unknown) => {
      log.error('[Flows] could not tell the instances of new jobs', { error })
    })
  }

  async close(): Promise<void> {
    this.unwatch()
    this.bus.close()
    await this.database.close()
  }
}
