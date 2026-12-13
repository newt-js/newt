import { toErrorResponse }            from '../../application/http/errors'
import { noteRequest }                from '../../application/http/request'
import { notes }                      from '../../application/http/request'
import { requestHost }                from '../../application/http/request'
import { withHeadersSet }             from '../../application/http/responses'
import { HttpRouter }                 from '../../application/http/router/http-router'
import { MAX_BODY_BYTES }             from '../../application/http/router/http-router'
import { PathPattern }                from '../../application/http/router/path-pattern'
import type { ContentSecurityPolicy } from './frontend'
import { serveFrontend }              from './frontend'

/** A frontend at a path: a built app's folder, or a server's address, a dev server's, asked for it. */
export type FrontendMount = {
  path: string
  app: string
}

/** Headers every answer carries, by name: each given replaces newt's, and null leaves one out. */
export type SecurityHeaders = Record<string, string | null>

/** Strict-Transport-Security: for how long, a year unless told, for subdomains too, and to be preloaded. */
export type Hsts = { maxAgeSeconds?: number, includeSubDomains?: boolean, preload?: boolean }

/** The headers every answer carries unless told. */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY',
}

/** What serve answers, and how. */
export type ServeOptions = {
  port: number
  routers?: HttpRouter[]
  routes?: Bun.Serve.Routes<undefined, string>
  frontend?: string | FrontendMount[]
  proxy?: Record<string, string>
  development?: boolean
  health?: boolean
  drainMs?: number
  trustProxy?: number
  securityHeaders?: SecurityHeaders | false
  hsts?: Hsts | boolean
  csp?: ContentSecurityPolicy | false
  maxBodyBytes?: number
  idleTimeoutSeconds?: number
}

/** Where serve answers one of runContexts's contexts. */
export type ServedSite = {
  name: string
  /** The hosts it answers at, lower case, `*.<host>` for every subdomain of one; none, at any host no site has. */
  hosts: string[]
  /** Its app's prefix and its API's, '' for the root. */
  app: string
  api: string
  router?: HttpRouter
  /** Its apps, each at its full prefix: a built folder, or a dev server's address. */
  apps?: { prefix: string, app: string }[]
  /** Its folders of files, each at its full prefix, served as they are. */
  files?: { prefix: string, folder: string }[]
  /** Its pages, at its app's prefix: asked beside its API. */
  pages?: HttpRouter
}

type Handler = (request: Request, server: Bun.Server<undefined>) => Response | Promise<Response>

const HEALTH_PATH = '/health-check'
const YEAR_SECONDS = 365 * 24 * 60 * 60
const METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'CONNECT', 'TRACE'])
const HOP_BY_HOP = ['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'host']

const notFound = () => Response.json({ error: { code: 'not_found', message: 'Not found' } }, { status: 404 })

const under = (path: string, prefix: string) => prefix === '' || path === prefix || path.startsWith(`${prefix}/`)

/** Serves its routers' routes, the routes beside them, its proxies and its frontends, on one Bun server. */
export function serve(options: ServeOptions): Bun.Server<undefined> {
  return serveContexts(options, [])
}

/**
 * serve, with what runContexts knows of its contexts: where each one answers. A request at a host of one of them
 * is theirs alone; at any other, it is for the contexts at no host, and then for serve's own routes and frontends.
 * Every answer carries the security headers, its own first.
 */
export function serveContexts(options: ServeOptions, sites: ServedSite[]): Bun.Server<undefined> {
  const development = options.development ?? false
  const own = options.routers ?? []
  const routersOf = ({ router, pages }: ServedSite) => [...router ? [router] : [], ...pages ? [pages] : []]
  const routers = [...own, ...sites.flatMap(routersOf)]
  const headers = securityHeadersOf(options.securityHeaders, options.hsts)
  const trustProxy = options.trustProxy ?? 0
  const appAt = (prefix: string, app: string): Handler =>
    /^https?:\/\//.test(app) ? proxyTo(app) : serveFrontend(app, options.csp, prefix, { development })

  // serve's own frontends, the one at the longest prefix first.
  const mounts = options.frontend === undefined ? [] : Array.isArray(options.frontend) ? options.frontend : [{ path: '/', app: options.frontend }]
  const frontends = mounts.map(({ path, app }) => {
    const prefix = prefixOf(path)
    return { path, prefix, answer: appAt(prefix, app) }
  })
  frontends.forEach(({ path, prefix }, i) => {
    if (frontends.findIndex(other => other.prefix === prefix) !== i) throw new Error(`Two frontends at ${path}`)
  })
  frontends.sort((a, b) => b.prefix.length - a.prefix.length)
  // What each context serves as it is: its apps, whose pages say where each is, and its files, with no page for what is not there.
  const mountsOf = new Map(sites.map(site => [site.name, [
    ...(site.apps ?? []).map(({ prefix, app }) => ({ prefix, answer: withSiteMeta(appAt(prefix, app), { app: prefix, api: site.api }) })),
    ...(site.files ?? []).map(({ prefix, folder }) => {
      const files = serveFrontend(folder, options.csp, prefix, { fallback: false })
      return { prefix, answer: (async request => await files(request) ?? notFound()) as Handler }
    }),
  ]]))

  // The sites a request is for: those at its host, with its port and without, or one level under; else those at none.
  const byHost = new Map<string, ServedSite[]>()
  for (const site of sites) {
    site.hosts.forEach(host => byHost.getOrInsertComputed(host, () => []).push(site))
  }
  const anywhere = sites.filter(site => site.hosts.length === 0)
  const sitesAt = (request: Request) => {
    const host = requestHost(request)
    for (const each of host === null ? [] : [host, host.replace(/:\d+$/, '')]) {
      const found = [...byHost.get(each) ?? [], ...byHost.get(`*.${each.slice(each.indexOf('.') + 1)}`) ?? []]
      if (found.length > 0) return { owned: true, sites: found }
    }
    return { owned: false, sites: anywhere }
  }

  let stopping = false
  const answer: Handler = (request, server) => {
    const { owned, sites: here } = sitesAt(request)
    const path = new URL(request.url).pathname
    if (options.health && (path === HEALTH_PATH || here.some(({ name, router }) => router && path === `/${name}${HEALTH_PATH}`))) {
      return Response.json({ status: stopping ? 'stopping' : 'ok' }, { status: stopping ? 503 : 200 })
    }
    // A route of their APIs or of their pages; else, of the routers' prefixes and their apps and files, the longest the
    // path is under owns it: an app under another context's pages answers in its place. An app or files answer a GET
    // or a HEAD, its bare path with a 301 to it with its /, and any other method a 404.
    const routers = here.flatMap(routersOf)
    const routed = answerOf(routers, request, { routesOnly: true })
    if (routed) return routed
    const holder = Math.max(-1, ...routers.filter(router => under(path, router.prefix)).map(router => router.prefix.length))
    const reads = request.method === 'GET' || request.method === 'HEAD'
    const mount = here.flatMap(each => mountsOf.get(each.name)!).filter(each => under(path, each.prefix)).sort((a, b) => b.prefix.length - a.prefix.length)[0]
    if (mount && mount.prefix.length > holder) {
      if (!reads) return notFound()
      if (path === mount.prefix && mount.prefix !== '') return new Response(null, { status: 301, headers: { location: `${path}/${new URL(request.url).search}` } })
      return mount.answer(request, server)
    }
    const answered = answerOf(routers, request)
    if (answered) return answered
    if (mount && reads) return mount.answer(request, server)
    if (owned) return notFound()
    const frontend = frontends.find(({ prefix }) => under(path, prefix))
    // Pages at the root hold what no route takes, but for serve's own routes and a frontend at a longer path.
    if (here.some(({ pages }) => pages?.prefix === '')) return answerOf(own, request) ?? (frontend?.prefix ? frontend.answer(request, server) : notFound())
    return answerOf(own, request) ?? (frontend ? frontend.answer(request, server) : new Response('Not found', { status: 404 }))
  }
  const secured = (response: Response) => {
    const missing = Object.entries(headers).filter(([name]) => !response.headers.has(name))
    return missing.length === 0 ? response : withHeadersSet(response, Object.fromEntries(missing))
  }
  const noted = (handler: Handler): Handler => async (request, server) => {
    noteRequest(request, server.requestIP(request)?.address ?? null, trustProxy)
    return secured(await handler(request, server))
  }
  // serve's own routes are not at a context's host.
  const ownRoute = (handler: Handler): Handler => noted((request, server) => sitesAt(request).owned ? answer(request, server) : handler(request, server))
  const healthPaths = options.health ? [HEALTH_PATH, ...sites.filter(({ router }) => router).map(({ name }) => `/${name}${HEALTH_PATH}`)] : []
  const proxied = Object.entries(options.proxy ?? {}).flatMap(([path, target]) => {
    const prefix = prefixOf(path)
    const route = proxyTo(target)
    return prefix === '' ? [['/*', route]] : [[prefix, route], [`${prefix}/*`, route]]
  })
  const server = Bun.serve({
    port: options.port,
    development,
    maxRequestBodySize: Math.max(options.maxBodyBytes ?? MAX_BODY_BYTES, ...routers.map(router => router.largestBody())),
    ...(options.idleTimeoutSeconds === undefined ? {} : { idleTimeout: options.idleTimeoutSeconds }),
    routes: {
      ...wrapped(Object.fromEntries([...healthPaths, ...routers.flatMap(router => router.paths())].map(path => [path, answer])), noted),
      ...wrapped({ ...options.routes, ...Object.fromEntries(proxied) }, ownRoute),
    },
    fetch: noted(answer),
    ...(development ? {} : { error: (error: Error) => secured(toErrorResponse(error)) }),
  })
  const stop = server.stop.bind(server)
  server.stop = async (closeActiveConnections?: boolean) => {
    const first = !stopping
    stopping = true
    if (options.drainMs && first && !closeActiveConnections) {
      await Bun.sleep(options.drainMs)
    }
    return stop(closeActiveConnections)
  }
  return server
}

/** Sends a request on to the server at `target`, path and query, saying who asked; its answer comes back as it is. */
export function proxyTo(target: string): (request: Request, server: Bun.Server<undefined>) => Promise<Response> {
  const origin = new URL(target).origin
  return async (request, server) => {
    const url = new URL(request.url)
    const headers = new Headers(request.headers)
    for (const name of HOP_BY_HOP) {
      headers.delete(name)
    }
    headers.set('x-forwarded-host', requestHost(request) ?? url.host)
    headers.set('x-forwarded-proto', url.protocol.slice(0, -1))
    const from = server.requestIP(request)?.address
    if (from) {
      const before = request.headers.get('x-forwarded-for')
      headers.set('x-forwarded-for', before ? `${before}, ${from}` : from)
    }
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
    const answer = await fetch(`${origin}${url.pathname}${url.search}`, {
      method: request.method,
      headers,
      ...(hasBody ? { body: request.body, duplex: 'half' } : {}),
      redirect: 'manual',
      decompress: false,
    } as RequestInit)
    return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers: new Headers(answer.headers) })
  }
}

/** A path as a prefix: it starts with /, and '/' is ''. `name` says whose it is, when it does not. */
export function prefixOf(path: string, name = 'A frontend\'s path'): string {
  if (!path.startsWith('/')) {
    throw new Error(`${name} is ${path}: a path starts with /`)
  }
  return path.replace(/\/+$/, '')
}

/** The headers every answer carries: newt's, or what it is told over them, names in lower case; HSTS only when asked. */
function securityHeadersOf(own: SecurityHeaders | false | undefined, hsts: Hsts | boolean | undefined): Record<string, string> {
  const headers: Record<string, string | null> = own === false ? {} : { ...SECURITY_HEADERS, ...own }
  if (hsts) {
    const { maxAgeSeconds = YEAR_SECONDS, includeSubDomains = false, preload = false } = hsts === true ? {} : hsts
    headers['strict-transport-security'] ??= [`max-age=${maxAgeSeconds}`, includeSubDomains && 'includeSubDomains', preload && 'preload'].filter(Boolean).join('; ')
  }
  return Object.fromEntries(Object.entries(headers).filter((entry): entry is [string, string] => entry[1] !== null).map(([name, value]) => [name.toLowerCase(), value]))
}

/** The answer of the router whose path fits a request best, whatever their order; else, unless `routesOnly`, of the first it is under. */
function answerOf(routers: HttpRouter[], request: Request, { routesOnly = false } = {}): Promise<Response> | null {
  let owner: { router: HttpRouter, pattern: PathPattern } | null = null
  for (const router of routers) {
    const pattern = router.match(request)
    if (pattern && (!owner || pattern.outranks(owner.pattern))) {
      owner = { router, pattern }
    }
  }
  if (owner) {
    return owner.router.answer(request)
  }
  if (routesOnly) {
    return null
  }
  for (const router of routers) {
    const answer = router.answer(request)
    if (answer) {
      return answer
    }
  }
  return null
}

/** Bun's routes, each handler of them, by itself or by method, through `note`; a fixed answer or a file left as it is. */
function wrapped(routes: Bun.Serve.Routes<undefined, string>, note: (handler: Handler) => Handler): Bun.Serve.Routes<undefined, string> {
  const isMethods = (route: unknown): route is Record<string, unknown> =>
    typeof route === 'object' && route !== null && !(route instanceof Response) && !(route instanceof Blob)
    && Object.keys(route).length > 0 && Object.keys(route).every(key => METHODS.has(key))
  return Object.fromEntries(Object.entries(routes).map(([path, route]) => [path,
    typeof route === 'function' ? note(route as Handler)
      : isMethods(route) ? Object.fromEntries(Object.entries(route).map(([method, handler]) => [method, typeof handler === 'function' ? note(handler as Handler) : handler]))
        : route,
  ])) as Bun.Serve.Routes<undefined, string>
}

/**
 * A context's app, whose pages say where it is: `<meta name="newt:app">` with its full path, '' for the root, and
 * `<meta name="newt:api">` with its API's, so the frontend never guesses them. A page is asked for as it is, never
 * gzipped, so it can be rewritten.
 */
function withSiteMeta(answer: Handler, site: { app: string, api: string }): Handler {
  const escaped = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
  const meta = `<meta name="newt:app" content="${escaped(site.app)}"><meta name="newt:api" content="${escaped(site.api)}">`
  return async (request, server) => {
    let asked = request
    if (/\btext\/html\b/.test(request.headers.get('accept') ?? '')) {
      const headers = new Headers(request.headers)
      headers.delete('accept-encoding')
      asked = new Request(request, { headers })
      const noted = notes.get(request)
      if (noted) notes.set(asked, noted)
    }
    const response = await answer(asked, server)
    const html = response.headers.get('content-type')?.startsWith('text/html') && !response.headers.has('content-encoding')
    if (!html) return response
    const headers = new Headers(response.headers)
    headers.delete('content-length')
    const rewriter = new HTMLRewriter().on('head', { element: head => void head.prepend(meta, { html: true }) })
    return new Response(await rewriter.transform(response).text(), { status: response.status, statusText: response.statusText, headers })
  }
}
