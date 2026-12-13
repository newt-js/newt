import { runAsActor }         from '../../../domain/actor/run-as-actor/run-as-actor'
import type { Cors }          from '../cors'
import { CrossOriginRefused } from '../errors'
import { NotSignedIn }        from '../errors'
import { requestHost }        from '../request'
import { withParams }         from '../request'
import { withHeadersSet }     from '../responses'
import type { Authenticator } from '../session'
import type { PathPattern }   from './path-pattern'
import { partsOf }            from './path-pattern'
import type { HttpRoute }     from './route-options'
import type { RouteGuard }    from './route-options'

// The layers a router wraps each of its routes in.

/** A route whose answers no cache keeps, unless one says how itself. */
export function noStore(route: HttpRoute): HttpRoute {
  return async request => {
    const response = await route(request)
    return response.headers.has('cache-control') ? response : withHeadersSet(response, { 'cache-control': 'no-store' })
  }
}

/** A route whose answer carries the cookies it set or deleted, one Set-Cookie each. */
export function withCookies(route: HttpRoute): HttpRoute {
  return async request => {
    const response = await route(request)
    const cookies = request.cookies.toSetCookieHeaders()
    if (cookies.length === 0) {
      return response
    }
    const copy = new Response(response.body, response)
    for (const cookie of cookies) {
      copy.headers.append('set-cookie', cookie)
    }
    return copy
  }
}

/**
 * A route that refuses what a page of another origin sends, cookies or not: its own pages may, as may the person by
 * hand and whoever sends from no page. An origin its cors names gets through, but never with cookies. A browser says
 * where it sends from in Sec-Fetch-Site; an older one, by its Origin against the host it asked for.
 */
export function sameOrigin(route: HttpRoute, cors: Cors | undefined): HttpRoute {
  const fromOwnOrigin = (request: Request) => {
    const site = request.headers.get('sec-fetch-site')
    if (site) {
      return site === 'same-origin' || site === 'none'
    }
    const origin = request.headers.get('origin')
    if (!origin) {
      return true
    }
    try {
      return new URL(origin).host.toLowerCase() === requestHost(request)
    } catch {
      return false
    }
  }
  return request => {
    if (fromOwnOrigin(request)) {
      return route(request)
    }
    const origin = request.headers.get('origin')
    const allowed = cors && origin && (cors.origin === '*' || cors.origin.includes(origin))
    if (!allowed || request.headers.has('cookie')) {
      throw new CrossOriginRefused()
    }
    return route(request)
  }
}

/** A route run as whoever the authenticator says sent the request: NotSignedIn when nobody did, or there is none. */
export function signedIn(route: HttpRoute, authenticator: () => Authenticator | null): HttpRoute {
  return async request => {
    const authenticate = authenticator()
    const actor = authenticate ? await authenticate(request) : null
    if (!actor) {
      throw new NotSignedIn()
    }
    return runAsActor(actor, () => route(request))
  }
}

/** A route behind the guards of the paths it is under, each given the params of its own path. */
export function guarded(route: HttpRoute, guards: () => { pattern: PathPattern, guard: RouteGuard }[]): HttpRoute {
  return async request => {
    const { params } = request
    const parts = partsOf(new URL(request.url).pathname) ?? []
    for (const { pattern, guard } of guards()) {
      const values = pattern.matchStart(parts)
      if (!values) {
        continue
      }
      try {
        await guard(withParams(request, pattern.params(values)))
      } finally {
        withParams(request, params)
      }
    }
    return route(request)
  }
}
