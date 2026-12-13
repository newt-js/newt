import { withHeadersSet } from './responses'
import type { HttpRoute } from './router/route-options'

/** Which pages of other origins may call a route, what they may send it and what they may read of its answer. */
export type Cors = {
  origin: '*' | string[]
  headers?: string[]
  expose?: string[]
  maxAge?: number
}

const MAX_AGE = 86400

/** The headers of CORS for a request: with `methods`, a preflight's; else what a page may read of the answer. */
export function corsHeaders(cors: Cors, request: Request, methods?: string[]): Record<string, string> {
  const sent = request.headers.get('origin')
  const origin = cors.origin === '*' ? '*' : sent && cors.origin.includes(sent) ? sent : null
  const headers: Record<string, string> = cors.origin === '*' ? {} : { vary: 'origin' }
  if (!origin) {
    return headers
  }
  headers['access-control-allow-origin'] = origin
  if (methods) {
    headers['access-control-allow-methods'] = methods.join(', ')
    if (cors.headers?.length) {
      headers['access-control-allow-headers'] = cors.headers.join(', ')
    }
    headers['access-control-max-age'] = String(cors.maxAge ?? MAX_AGE)
  } else if (cors.expose?.length) {
    headers['access-control-expose-headers'] = cors.expose.join(', ')
  }
  return headers
}

/** Two lists of names as one, each once whatever its case, the first spelling kept; `*` alone if either says it. */
function joined(first: string, second: string): string {
  const names = `${first},${second}`.split(',').map(name => name.trim()).filter(Boolean)
  if (names.includes('*')) {
    return '*'
  }
  return names.filter((name, i) => names.findIndex(other => other.toLowerCase() === name.toLowerCase()) === i).join(', ')
}

/**
 * A route whose answers say what a page of another origin may read: who may call is CORS's alone, so the answer's own
 * `access-control-allow-*` are left out where CORS gives none, and its lists are joined with CORS's.
 */
export function withCors(route: HttpRoute, cors: Cors | undefined): HttpRoute {
  if (!cors) {
    return route
  }
  return async request => {
    const response = await route(request)
    const own = corsHeaders(cors, request)
    const headers: Record<string, string | null> = { ...own }
    for (const [name] of response.headers) {
      if (name.startsWith('access-control-allow-') && own[name] === undefined) {
        headers[name] = null
      }
    }
    for (const name of ['vary', 'access-control-expose-headers']) {
      const theirs = response.headers.get(name)
      if (theirs !== null && own[name] !== undefined) {
        headers[name] = joined(theirs, own[name])
      }
    }
    return withHeadersSet(response, headers)
  }
}
