import type { Clock }         from '../../../domain/clock/clock'
import type { Database }      from '../../database/database'
import type { Cors }          from '../cors'
import type { Idempotency }   from '../idempotency'
import type { HttpRateLimit } from '../rate-limits'
import type { HttpRequest }   from '../request'

/** How a route is served: public, for other origins, its errors, its limits, its body's size, idempotent. */
export type RouteOptions = {
  public?: boolean
  cors?: Cors
  onError?: ErrorHandler
  rateLimit?: HttpRateLimit | HttpRateLimit[] | false
  maxBodyBytes?: number
  crossOrigin?: boolean
  idempotency?: Idempotency | false
}

/** A route: a request's answer. */
export type HttpRoute<Path extends string = string> = (request: HttpRequest<Path>) => Response | Promise<Response>

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** The answer of what a route threw. */
export type ErrorHandler = (error: unknown, request: Request) => Response | Promise<Response>

/** A group's options: those of every route in it, and the middleware they run behind. */
export type GroupOptions<Prefix extends string> = RouteOptions & {
  middleware?: Middleware<Prefix>
}

/** What a group's routes run behind: it answers, or calls `next` for the route's own answer. */
export type Middleware<Prefix extends string> = (request: HttpRequest<Prefix>, next: () => Promise<Response>) => Response | Promise<Response>

/** Who may go on under a path: it throws to refuse. It answers nothing, so a `false` that would refuse no one does not compile. */
export type RouteGuard<Path extends string = string> = (request: HttpRequest<Path>) => void | Promise<void>

/** A router's options: its routes' and its own prefix, host, the database idempotency keeps its keys in and its clock. */
export type HttpRouterOptions = RouteOptions & {
  prefix?: string
  /** The context's own host, when it answers at one: its public address is there, not at PUBLIC_URL. */
  host?: string
  database?: Pick<Database, 'records'>
  clock?: Clock
}
