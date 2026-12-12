import type { LayeredOptions } from '../../layers/layering'
import { addLimits }           from '../../rate-limits/add-limits/add-limits'
import type { HttpRequest }    from '../../request/http-request'
import type { GroupOptions }   from '../group-options'
import type { HttpMethod }     from '../http-route'
import type { HttpRoute }      from '../http-route'
import type { Middleware }     from '../middleware'
import type { RouteOptions }   from '../route-options'

type Register = (method: HttpMethod, path: string, route: HttpRoute<any>, options: LayeredOptions) => void

export class HttpGroup<Prefix extends string> {

  constructor(
    private readonly register: Register,
    private readonly prefix: Prefix,
    private readonly middleware: Middleware<Prefix> | undefined,
    private readonly options: RouteOptions = {},
  ) {}

  get<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`>, options?: RouteOptions): void {
    this.register('GET', `${this.prefix}${path}`, this.around(route), this.with(options))
  }

  post<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`>, options?: RouteOptions): void {
    this.register('POST', `${this.prefix}${path}`, this.around(route), this.with(options))
  }

  put<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`>, options?: RouteOptions): void {
    this.register('PUT', `${this.prefix}${path}`, this.around(route), this.with(options))
  }

  patch<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`>, options?: RouteOptions): void {
    this.register('PATCH', `${this.prefix}${path}`, this.around(route), this.with(options))
  }

  delete<Path extends string>(path: Path, route: HttpRoute<`${Prefix}${Path}`>, options?: RouteOptions): void {
    this.register('DELETE', `${this.prefix}${path}`, this.around(route), this.with(options))
  }

  /** A group under this one: behind its middleware first, with its options and, over them, its own. */
  group<Own extends string>(prefix: Own, { middleware, ...options }: GroupOptions<`${Prefix}${Own}`> = {}): HttpGroup<`${Prefix}${Own}`> {
    const both: Middleware<`${Prefix}${Own}`> = (request, next) => this.around<Own>(async () => middleware ? middleware(request, next) : next())(request)
    return new HttpGroup(this.register, `${this.prefix}${prefix}`, both, this.with(options))
  }

  private with(options: RouteOptions = {}): LayeredOptions {
    return { ...this.options, ...options, rateLimit: addLimits(this.options.rateLimit, options.rateLimit) }
  }

  private around<Path extends string>(route: HttpRoute<`${Prefix}${Path}`>): HttpRoute<`${Prefix}${Path}`> {
    const middleware = this.middleware
    if (!middleware) return route
    return request => middleware(request as unknown as HttpRequest<Prefix>, async () => route(request))
  }
}
