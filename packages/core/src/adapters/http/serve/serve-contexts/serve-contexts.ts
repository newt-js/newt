import { toErrorResponse }     from '../../../../application/http/errors/to-error-response/to-error-response'
import { noteClientIp }        from '../../../../application/http/request/note-client-ip/note-client-ip'
import { noteRequestHost }     from '../../../../application/http/request/note-request-host/note-request-host'
import { withHeaders }         from '../../../../application/http/responses/with-headers/with-headers'
import { MAX_BODY_BYTES }      from '../../../../application/http/router/max-body-bytes/max-body-bytes'
import { answerAtSites }       from '../answer-at-sites/answer-at-sites'
import { answerOf }            from '../answer-of/answer-of'
import { contextApps }         from '../context-apps/context-apps'
import { frontendsOf }         from '../frontends-of/frontends-of'
import type { Handler }        from '../handler'
import { mountsOf }            from '../mounts-of/mounts-of'
import { proxied }             from '../proxied/proxied'
import { routesOf }            from '../routes-of/routes-of'
import { securityHeadersOf }   from '../security-headers-of/security-headers-of'
import type { ServeOptions }   from '../serve-options'
import type { ServedContexts } from '../served-contexts'
import { sitesAt }             from '../sites-at/sites-at'
import { wrapped }             from '../wrapped/wrapped'

const HEALTH_PATH = '/health-check'

const notFound = () => Response.json({ error: { code: 'not_found', message: 'Not found' } }, { status: 404 })

/**
 * serve, with what runContexts knows of its contexts: where each one answers. A request at a host of one of them
 * is theirs alone; at any other, it is for the contexts at no host, and then for serve's own routes and frontends.
 */
export function serveContexts(options: ServeOptions, contexts: ServedContexts): Bun.Server<undefined> {
  const development = options.development ?? false
  const own = options.routers ?? []
  const { sites } = contexts
  const routers = [...own, ...sites.flatMap(({ router }) => router ? [router] : [])]
  let stopping = false
  const answerHealth = () => Response.json({ status: stopping ? 'stopping' : 'ok' }, { status: stopping ? 503 : 200 })
  const withRouter = sites.filter(({ router }) => router)
  const healthPaths = options.health ? [HEALTH_PATH, ...withRouter.map(({ name }) => `/${name}${HEALTH_PATH}`)] : []
  const headers = securityHeadersOf(options.securityHeaders, options.hsts)
  const trustProxy = options.trustProxy ?? 0
  const frontend = frontendsOf(mountsOf(options.frontend), options.csp, { development })
  const apps = contextApps(sites, options.csp, { development })
  const at = sitesAt(sites)
  const answerOwn: Handler = (request, server) => answerOf(own, request) ?? frontend(request, server)
  const answer: Handler = (request, server) => {
    const { owned, sites: here } = at(request)
    const path = new URL(request.url).pathname
    const isHealth = options.health && (path === HEALTH_PATH || here.some(({ name, router }) => router && path === `/${name}${HEALTH_PATH}`))
    if (isHealth) return answerHealth()
    return answerAtSites(here, apps, request, server) ?? (owned ? notFound() : answerOwn(request, server))
  }
  const noted = (handler: Handler): Handler => async (request, server) => {
    noteClientIp(request, server.requestIP(request)?.address ?? null, trustProxy)
    noteRequestHost(request, trustProxy)
    return withHeaders(await handler(request, server), headers)
  }
  // serve's own routes are not at a context's host.
  const ownRoute = (handler: Handler): Handler => noted((request, server) => at(request).owned ? answer(request, server) : handler(request, server))
  const health = Object.fromEntries(healthPaths.map(path => [path, answer]))
  const server = Bun.serve({
    port: options.port,
    development,
    maxRequestBodySize: Math.max(options.maxBodyBytes ?? MAX_BODY_BYTES, ...routers.map(router => router.largestBody())),
    ...(options.idleTimeoutSeconds === undefined ? {} : { idleTimeout: options.idleTimeoutSeconds }),
    routes: {
      ...wrapped({ ...health, ...routesOf(routers, answer) }, noted),
      ...wrapped({ ...options.routes, ...proxied(options.proxy) }, ownRoute),
    },
    fetch: noted(answer),
    ...(development ? {} : { error: (error: Error) => withHeaders(toErrorResponse(error), headers) }),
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
