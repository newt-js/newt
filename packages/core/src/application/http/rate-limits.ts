import { findCurrentActor }   from '../../domain/actor/find-current-actor/find-current-actor'
import type { RateLimitTake } from '../runtime/rate-limits/rate-limit-take'
import { RateLimit }          from '../runtime/rate-limits/rate-limit/rate-limit'
import type { HttpRequest }   from './request'
import { clientIp }           from './request'
import { withHeadersSet }     from './responses'
import type { HttpRoute }     from './router/route-options'

/** A limit of a route, counted by who is signed in (else their address), by their address, or by a key of its own. */
export type HttpRateLimit = {
  limit: RateLimit
  by?: 'actor' | 'ip' | ((request: HttpRequest) => string | null)
}

type Limits = HttpRateLimit | HttpRateLimit[] | false | undefined

/** The limits of a route: those above it first, then its own, each once; `false` leaves out those above. */
export function addLimits(outer: Limits, own: Limits): HttpRateLimit[] | false {
  if (own === false) {
    return false
  }
  const all = [outer, own].flatMap(limits => (!limits ? [] : Array.isArray(limits) ? limits : [limits]))
  return all.filter((each, i) => all.findIndex(other => other.limit.name === each.limit.name) === i)
}

/** Who a limit counts a request against, or null when its own key leaves the request out. */
function whoIs({ by = 'actor' }: HttpRateLimit, request: HttpRequest): string | null {
  if (typeof by === 'function') {
    const key = by(request)
    return key === null ? null : `key:${key}`
  }
  const actor = by === 'actor' ? findCurrentActor() : undefined
  return actor ? `actor:${actor.userId}` : `ip:${clientIp(request) ?? 'unknown'}`
}

/**
 * A route held to its limits, its own first: one it refuses counts against none above it. Its answer says the limit
 * closest to running out.
 */
export function rateLimited(route: HttpRoute, limits: HttpRateLimit[]): HttpRoute {
  if (limits.length === 0) {
    return route
  }
  return async request => {
    let closest: RateLimitTake | null = null
    for (const each of limits.toReversed()) {
      const who = whoIs(each, request)
      if (who === null) {
        continue
      }
      const take = await each.limit.take(who)
      if (!closest || take.remaining < closest.remaining) {
        closest = take
      }
    }
    const response = await route(request)
    if (!closest) {
      return response
    }
    return withHeadersSet(response, { 'ratelimit-limit': String(closest.limit), 'ratelimit-remaining': String(closest.remaining) })
  }
}
