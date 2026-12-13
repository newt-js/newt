import type { Clock }             from '../../../domain/clock/clock'
import { systemClock }            from '../../../domain/clock/clock'
import { requiredEnv }            from '../../data/data'
import type { Database }          from '../../database/database'
import { handle }                 from '../body'
import { corsHeaders }            from '../cors'
import { withCors }               from '../cors'
import { MethodNotAllowed }       from '../errors'
import { RouteNotFound }          from '../errors'
import type { KeptAnswer }        from '../idempotency'
import { idempotent }             from '../idempotency'
import type { HttpRateLimit }     from '../rate-limits'
import { addLimits }              from '../rate-limits'
import { rateLimited }            from '../rate-limits'
import type { HttpRequest }       from '../request'
import { withParams }             from '../request'
import { withHeadersSet }         from '../responses'
import type { Authenticator }     from '../session'
import { guarded }                from './layers'
import { noStore }                from './layers'
import { sameOrigin }             from './layers'
import { signedIn }               from './layers'
import { withCookies }            from './layers'
import { PathPattern }            from './path-pattern'
import { partsOf }                from './path-pattern'
import type { GroupOptions }      from './route-options'
import type { HttpMethod }        from './route-options'
import type { HttpRoute }         from './route-options'
import type { HttpRouterOptions } from './route-options'
import type { Middleware }        from './route-options'
import type { Routable }          from './route-options'
import type { RouteGuard }        from './route-options'
import type { RouteOptions }      from './route-options'
import { TO_ROUTE }               from './route-options'

/** The most bytes a body may have, unless its route says. */
export const MAX_BODY_BYTES = 1024 * 1024

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

/** A route's options once those above it are added: its rate limits are all of them, or none. */
type OwnOptions = RouteOptions & { rateLimit: HttpRateLimit[] | false }

type Registered = { route: HttpRoute, options: RouteOptions, pattern: PathPattern }

type Entry = { pattern: PathPattern, byMethod: Map<HttpMethod, Registered> }

/** How a group registers a route on its router: with its options, and behind its middleware. */
type Register = (method: HttpMethod, path: string, route: HttpRoute<any> | Routable, options: OwnOptions, around?: (route: HttpRoute) => HttpRoute) => void

/** The routes of a context's API, under its prefix, each inside the layers every route goes through. */
export class HttpRouter {

  private readonly table = new Map<string, Entry>()
  readonly prefix: string
  readonly host: string | undefined
  private readonly defaults: RouteOptions
  private authenticator: Authenticator | null = null
  private readonly guards: { pattern: PathPattern, guard: RouteGuard }[] = []
  private readonly database: Pick<Database, 'records'> | undefined
  private readonly clock: Clock
  private readonly around: ((route: HttpRoute) => HttpRoute) | undefined

  constructor({ prefix, host, database, clock, around, ...defaults }: HttpRouterOptions = {}) {
    this.prefix = prefix ?? '/api'
    this.host = host
    this.defaults = defaults
    this.database = database
    this.clock = clock ?? systemClock
    this.around = around
  }

  /**
   * Where its routes answer from outside, under its prefix: at its own host if it has one, with PUBLIC_URL's scheme,
   * or else at PUBLIC_URL. Read on each call, so `.env` can change under the tests.
   */
  publicUrl(): string {
    const backend = requiredEnv('PUBLIC_URL')
    const origin = this.host ? `${new URL(backend).protocol}//${this.host}` : backend
    return `${origin}${this.prefix}`
  }

  authenticateWith(authenticator: Authenticator): void {
    this.authenticator = authenticator
  }

  /**
   * Who may go on at a path and under it, whatever module its routes are of: `guard` throws to refuse. It runs once the
   * caller is signed in, on public routes too. Given in the context's `initialize`, once its modules have registered
   * their routes, since who may is often known by a module that the path's own cannot use.
   */
  guard<Path extends string>(path: Path, guard: RouteGuard<Path>): void {
    const pattern = new PathPattern(`${this.prefix}${path}`)
    if (pattern.segments.some(segment => segment.kind === 'rest')) {
      throw new Error(`A guard covers all that is under its path, so it has no '*': ${path}`)
    }
    if (![...this.table.values()].some(({ pattern: route }) => pattern.covers(route))) {
      throw new Error(`No route is at ${path} or under it, so its guard would let everyone in: check the path, and give it after the routes are registered`)
    }
    this.guards.push({ pattern, guard: guard as RouteGuard })
  }

  get<Path extends string>(path: Path, route: HttpRoute<Path> | Routable, options?: RouteOptions): void {
    this.add('GET', path, route, options)
  }

  post<Path extends string>(path: Path, route: HttpRoute<Path> | Routable, options?: RouteOptions): void {
    this.add('POST', path, route, options)
  }

  put<Path extends string>(path: Path, route: HttpRoute<Path> | Routable, options?: RouteOptions): void {
    this.add('PUT', path, route, options)
  }

  patch<Path extends string>(path: Path, route: HttpRoute<Path> | Routable, options?: RouteOptions): void {
    this.add('PATCH', path, route, options)
  }

  delete<Path extends string>(path: Path, route: HttpRoute<Path> | Routable, options?: RouteOptions): void {
    this.add('DELETE', path, route, options)
  }

  group<Prefix extends string>(prefix: Prefix, { middleware, ...options }: GroupOptions<Prefix> = {}): HttpGroup<Prefix> {
    const register: Register = (method, path, route, own, around) => this.register(method, path, route, own, around)
    return new HttpGroup(register, prefix, middleware, { ...options, rateLimit: addLimits(this.defaults.rateLimit, options.rateLimit) })
  }

  /** The answer of the route a request is for; under its prefix, a 404 when it has none; else null, it is not its. */
  answer(request: Request): Promise<Response> | null {
    const pathname = new URL(request.url).pathname
    const parts = partsOf(pathname)
    const found = parts ? this.find(parts) : null
    if (found) {
      return this.answerAt(found.entry, found.values, request)
    }
    if (this.prefix !== '' && (pathname === this.prefix || pathname.startsWith(`${this.prefix}/`))) {
      const notFound = noStore(handle(() => {
        throw new RouteNotFound(request.method, pathname)
      }, this.defaults.onError))
      return Promise.resolve(notFound(withParams(request, {})))
    }
    return null
  }

  /** The path of the route a request is for, if it has one. */
  match(request: Request): PathPattern | null {
    const parts = partsOf(new URL(request.url).pathname)
    return (parts ? this.find(parts) : null)?.entry.pattern ?? null
  }

  /** The paths serve sends it: its routes' and, under a prefix, all that is under it. */
  paths(): string[] {
    const own = [...this.table.values()].map(({ pattern }) => pattern.path).filter(path => path !== '')
    return this.prefix === '' ? own : [this.prefix, `${this.prefix}/*`, ...own]
  }

  /** The most bytes a body of any of its routes may have. */
  largestBody(): number {
    const all = [...this.table.values()].flatMap(({ byMethod }) => [...byMethod.values()].map(({ options }) => options.maxBodyBytes ?? MAX_BODY_BYTES))
    return Math.max(0, ...all)
  }

  private add(method: HttpMethod, path: string, route: HttpRoute<any> | Routable, own?: RouteOptions): void {
    this.register(method, path, route, { ...own, rateLimit: addLimits(this.defaults.rateLimit, own?.rateLimit) })
  }

  /**
   * A route at its path: made, if what is given makes it, once it knows where; behind its group's middleware, then
   * inside the router's own layer, then inside those every route goes through.
   */
  private register(method: HttpMethod, path: string, given: HttpRoute<any> | Routable, own: OwnOptions, middleware?: (route: HttpRoute) => HttpRoute): void {
    // With no prefix, '' is the root: a group at '' and its route at '' answer '/'.
    const pattern = new PathPattern(`${this.prefix}${path}` || '/')
    const entry = this.table.get(pattern.shape) ?? { pattern, byMethod: new Map<HttpMethod, Registered>() }
    if (entry.byMethod.has(method)) {
      throw new Error(`Route ${method} ${pattern.path} is registered twice`)
    }
    const options = { ...this.defaults, ...own }
    const made = TO_ROUTE in given ? given[TO_ROUTE]({ method, path: pattern.path, router: this }) : given as HttpRoute
    const behind = middleware ? middleware(made) : made
    entry.byMethod.set(method, { route: this.layered(method, pattern, options, this.around ? this.around(behind) : behind), options, pattern })
    this.table.set(pattern.shape, entry)
  }

  /**
   * A route inside the layers every route goes through. A request meets them from the outermost: no-store, cookies,
   * cors, its errors answered, same origin, signed in, rate limited, guarded, idempotent; then its group's middleware.
   */
  private layered(method: HttpMethod, pattern: PathPattern, options: OwnOptions, route: HttpRoute): HttpRoute {
    let layered = route
    if (options.idempotency && method === 'POST') {
      if (options.public) {
        throw new Error(`${method} ${pattern.path} is public and idempotent: a key is kept per person signed in, and a public route's callers are no one, so they would share each other's answers. Leave idempotency out (\`idempotency: false\` under a group's or a router's)`)
      }
      if (!this.database) {
        throw new Error(`${method} ${pattern.path} is idempotent: its router needs a database (HttpRouterOptions.database, as ContextBase gives it), which keeps the first answers`)
      }
      const keys = this.database.records<KeptAnswer>('newt_idempotency_key')
      layered = idempotent(layered, { keys, clock: this.clock, ...(options.idempotency === true ? {} : options.idempotency) })
    }
    layered = guarded(layered, () => this.guards.filter(each => each.pattern.covers(pattern)))
    if (options.rateLimit) {
      layered = rateLimited(layered, options.rateLimit)
    }
    if (!options.public) {
      layered = signedIn(layered, () => this.authenticator)
    }
    if (method !== 'GET' && !options.crossOrigin) {
      layered = sameOrigin(layered, options.cors)
    }
    layered = handle(layered, options.onError, options.maxBodyBytes ?? MAX_BODY_BYTES)
    return noStore(withCookies(withCors(layered, options.cors)))
  }

  private find(parts: string[]): { entry: Entry, values: string[] } | null {
    let best: { entry: Entry, values: string[] } | null = null
    for (const entry of this.table.values()) {
      const values = entry.pattern.match(parts)
      if (values && (!best || entry.pattern.outranks(best.entry.pattern))) {
        best = { entry, values }
      }
    }
    return best
  }

  /** The answer at a path: its route for the method; a HEAD, its GET's without a body; a preflight; or else a 405. */
  private async answerAt(entry: Entry, values: string[], request: Request): Promise<Response> {
    const registered = entry.byMethod.get(request.method as HttpMethod)
    if (registered) {
      return registered.route(withParams(request, registered.pattern.params(values)))
    }
    const get = request.method === 'HEAD' ? entry.byMethod.get('GET') : undefined
    if (get) {
      const response = await get.route(withParams(request, get.pattern.params(values)))
      void response.body?.cancel().catch(() => {})
      return new Response(null, { status: response.status, statusText: response.statusText, headers: response.headers })
    }
    const all = [...entry.byMethod.values()]
    const methods = METHODS.filter(method => entry.byMethod.has(method)).flatMap(method => (method === 'GET' ? ['GET', 'HEAD'] : [method]))
    const cors = all.find(each => each.options.cors)?.options.cors
    const at = withParams(request, all[0]!.pattern.params(values))
    if (request.method === 'OPTIONS' && cors) {
      return new Response(null, { status: 204, headers: corsHeaders(cors, at, [...methods, 'OPTIONS']) })
    }
    const notAllowed = noStore(withCors(handle(() => {
      throw new MethodNotAllowed(request.method, entry.pattern.path)
    }, all[0]!.options.onError), cors))
    return withHeadersSet(await notAllowed(at), { allow: methods.join(', ') })
  }
}

/** Routes under a common path, behind a middleware, that share their options. */
export class HttpGroup<Prefix extends string> {

  constructor(
    private readonly register: Register,
    private readonly prefix: Prefix,
    private readonly middleware: Middleware<Prefix> | undefined,
    private readonly options: RouteOptions = {},
  ) {}

  get<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`> | Routable, options?: RouteOptions): void {
    this.add('GET', path, route, options)
  }

  post<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`> | Routable, options?: RouteOptions): void {
    this.add('POST', path, route, options)
  }

  put<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`> | Routable, options?: RouteOptions): void {
    this.add('PUT', path, route, options)
  }

  patch<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`> | Routable, options?: RouteOptions): void {
    this.add('PATCH', path, route, options)
  }

  delete<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`> | Routable, options?: RouteOptions): void {
    this.add('DELETE', path, route, options)
  }

  /** A group under this one: behind its middleware first, with its options and, over them, its own. */
  group<Own extends string>(prefix: Own, { middleware, ...options }: GroupOptions<`${Prefix}${Own}`> = {}): HttpGroup<`${Prefix}${Own}`> {
    const both: Middleware<`${Prefix}${Own}`> | undefined = this.middleware || middleware
      ? (request, next) => this.around<Own>(async () => middleware ? middleware(request, next) : next())(request)
      : undefined
    return new HttpGroup(this.register, `${this.prefix}${prefix}`, both, this.with(options))
  }

  private add<Path extends string>(method: HttpMethod, path: Path, route: HttpRoute<`${Prefix}${Path}`> | Routable, options?: RouteOptions): void {
    this.register(method, `${this.prefix}${path}`, route, this.with(options), this.middleware ? made => this.around(made as HttpRoute<`${Prefix}${Path}`>) as HttpRoute : undefined)
  }

  private with(options: RouteOptions = {}): OwnOptions {
    return { ...this.options, ...options, rateLimit: addLimits(this.options.rateLimit, options.rateLimit) }
  }

  private around<Path extends string>(route: HttpRoute<`${Prefix}${Path}`>): HttpRoute<`${Prefix}${Path}`> {
    const middleware = this.middleware
    if (!middleware) return route
    return request => middleware(request as unknown as HttpRequest<Prefix>, async () => route(request))
  }
}
