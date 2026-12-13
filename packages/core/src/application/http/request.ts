/** The params of a path: one string for each `:name` in it. */
export type ParamsOf<Path extends string> =
  string extends Path ? Record<string, string>
  : Path extends `${string}:${infer Param}/${infer Rest}` ? { [Name in Param | keyof ParamsOf<`/${Rest}`>]: string }
  : Path extends `${string}:${infer Param}` ? { [Name in Param]: string }
  : {}

/** A request as a route gets it: with the params of its path and its cookies. */
export type HttpRequest<Path extends string = string> = Request & {
  readonly params: ParamsOf<Path>
  readonly cookies: Bun.CookieMap
}

/** Gives a request its params, and its cookies, read from its header when first asked for. */
export function withParams<Path extends string = string>(request: Request, params: Record<string, string>): HttpRequest<Path> {
  Object.defineProperty(request, 'params', { value: params, configurable: true })
  if (!Object.getOwnPropertyDescriptor(request, 'cookies')) {
    let cookies: Bun.CookieMap | undefined
    Object.defineProperty(request, 'cookies', { get: () => (cookies ??= new Bun.CookieMap(request.headers.get('cookie') ?? '')), configurable: true })
  }
  return request as HttpRequest<Path>
}

/** What serve noted of each request it took: the address it comes from, and the host it was asked for behind a proxy. */
export const notes = new WeakMap<Request, { ip: string | null, host: string | null }>()

/** The entry of a list a proxy added to, `trustProxy` from its end: what the first trusted proxy saw. */
const forwarded = (list: string | null, trustProxy: number) => {
  const entries = list?.split(',').map(entry => entry.trim()).filter(Boolean) ?? []
  return trustProxy > 0 && entries.length > 0 ? entries[Math.max(0, entries.length - trustProxy)]! : null
}

/**
 * Notes where a request comes from and the host it was asked for. Behind `trustProxy` proxies, it is what the first of
 * them saw, never what the client wrote before it; with none trusted, the socket's address and its own Host.
 */
export function noteRequest(request: Request, socket: string | null, trustProxy: number): void {
  notes.set(request, {
    ip: forwarded(request.headers.get('x-forwarded-for'), trustProxy) ?? socket,
    host: forwarded(request.headers.get('x-forwarded-host'), trustProxy),
  })
}

/** The address a request comes from, as serve noted it; null for one it did not. */
export function clientIp(request: Request): string | null {
  return notes.get(request)?.ip ?? null
}

/** The host a request was asked for, in lower case: the one noted behind a proxy, or else its Host. */
export function requestHost(request: Request): string | null {
  return (notes.get(request)?.host ?? request.headers.get('host'))?.toLowerCase() ?? null
}
