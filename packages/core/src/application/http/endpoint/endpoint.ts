import type { z }            from 'zod'
// --------------------------------------------------------
import type { HttpRequest }  from '../request'
import type { ParamsOf }     from '../request'
import type { GroupOptions } from '../router/route-options'
import type { HttpMethod }   from '../router/route-options'
import type { HttpRoute }    from '../router/route-options'
import type { RouteOptions } from '../router/route-options'

/** What a schema gives once parsed; `undefined` for none. */
type Parsed<Schema> = Schema extends z.ZodType ? z.output<Schema> : undefined

/** What a schema takes; `undefined` for none. */
type Taken<Schema> = Schema extends z.ZodType ? z.input<Schema> : undefined

/** What an endpoint's handler gets: the params of its path, its query and its body parsed, and the request itself. */
export type EndpointInput<Path extends string, Query, Body> = {
  params: ParamsOf<Path>
  query: Parsed<Query>
  body: Parsed<Body>
  request: HttpRequest<Path>
}

/**
 * What an endpoint says: its input's schemas, its status when it is not 200 (204 without an answer), its route's options (`public`,
 * `rateLimit`, `idempotency`…) and its handler, which calls the use cases and gives what is answered as JSON (nothing, a 204), or a
 * `Response` of its own, answered as it is, only for what JSON cannot say: a redirect, a body that is not JSON. The cookies it set
 * and `cache-control: no-store` are put on every answer by its router.
 */
export type EndpointSpec<Path extends string, Query, Body, Output> = RouteOptions & {
  query?: Query
  body?: Body
  status?: number
  handler: (input: EndpointInput<Path, Query, Body>) => Output | Promise<Output>
}

/** What crosses an endpoint, for its clients: only a type, never a value. */
export type EndpointTypes<Path extends string, Query, Body, Output> = {
  params: ParamsOf<Path>
  query: Taken<Query>
  body: Taken<Body>
  output: Output
}

/** A group an endpoint is written under: its prefix, and its options and middleware. */
export type EndpointGroupStep = { readonly prefix: string, readonly options: GroupOptions<any> }

/**
 * One endpoint of an API: its method and path, its route and its options, and what crosses it. One written on a group
 * keeps its groups, from the outermost, and its path under them: a router mounts it on those groups of its own.
 */
export type Endpoint<
  Method extends HttpMethod = HttpMethod,
  Path extends string = string,
  Types extends EndpointTypes<Path, unknown, unknown, unknown> = EndpointTypes<Path, unknown, unknown, unknown>,
> = {
  readonly method: Method
  readonly path: Path
  readonly route: HttpRoute<Path>
  readonly options: RouteOptions
  readonly under?: { readonly groups: readonly EndpointGroupStep[], readonly path: string }
  /** Never set: what a client of the API's type sends and gets. */
  readonly types?: Types
}

/** How an endpoint of one method is written, under `Prefix`: its path, and what it says of itself. */
type Verb<Method extends HttpMethod, Prefix extends string> = <
  const Path extends `/${string}`,
  Query extends z.ZodType | undefined = undefined,
  Body extends z.ZodType | undefined = undefined,
  Output = unknown,
>(
  path: Path,
  spec: EndpointSpec<`${Prefix}${Path}`, Query, Body, Output>,
) => Endpoint<Method, `${Prefix}${Path}`, EndpointTypes<`${Prefix}${Path}`, Query, Body, Awaited<Output>>>

/** An endpoint for each method, under `Prefix`: `get`, `post`, `put`, `patch` and `delete`. */
export type EndpointVerbs<Prefix extends string> = { readonly [Method in HttpMethod as Lowercase<Method>]: Verb<Method, Prefix> }

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']

/** An endpoint of a method at a path: the route that parses its input, calls its handler and answers. */
function endpointOf(method: HttpMethod, path: string, { query, body, status, handler, ...options }: EndpointSpec<string, any, any, unknown>): Endpoint {
  const route: HttpRoute = async request => {
    const input = {
      params: request.params,
      query: query?.parse(Object.fromEntries(new URL(request.url).searchParams)),
      body: body?.parse(await request.json()),
      request,
    }
    const output = await handler(input as never)
    if (output instanceof Response) {
      return output
    }
    return output === undefined ? new Response(null, { status: status ?? 204 }) : Response.json(output, { status: status ?? 200 })
  }
  return { method, path, route, options }
}

/** The verbs that write each endpoint with `write`. */
function verbs<Prefix extends string>(write: (method: HttpMethod, path: string, spec: EndpointSpec<string, any, any, unknown>) => Endpoint): EndpointVerbs<Prefix> {
  return Object.fromEntries(METHODS.map(method => [method.toLowerCase(), (path: string, spec: EndpointSpec<string, any, any, unknown>) => write(method, path, spec)])) as never
}

/**
 * The endpoints of a context's API, one verb per method: its path, what it takes, parsed with its zod schemas before
 * its handler, and what it answers. An invalid input is a 400 with its issues, as every route's.
 *
 * ```ts
 * endpoint.patch('/contacts/:id', {
 *   body: ContactChanges,
 *   handler: ({ params, body }) => contacts.update({ id: params.id, ...body }),
 * })
 * ```
 */
export const endpoint: EndpointVerbs<''> = verbs(endpointOf)

/**
 * Endpoints under a common path, that share their options and middleware, as `HttpRouter`'s groups: its verbs write
 * one under its path, whose handler reads its params too, and `group` a group under it.
 */
export type EndpointGroup<Prefix extends string> = EndpointVerbs<Prefix> & {
  group<Own extends `/${string}`>(prefix: Own, options?: GroupOptions<`${Prefix}${Own}`>): EndpointGroup<`${Prefix}${Own}`>
}

/**
 * A group of endpoints at `prefix`, with its options and its middleware. A module offers its own to the others,
 * which write theirs under them:
 *
 * ```ts
 * const item = group('/contacts/:contactId')
 * item.get('/notes', { handler: ({ params }) => notes.ofContact(params.contactId) })  // GET /contacts/:contactId/notes
 * ```
 */
export function group<Prefix extends `/${string}`>(prefix: Prefix, options: GroupOptions<Prefix> = {}): EndpointGroup<Prefix> {
  return groupOf([{ prefix, options }])
}

/** The group under `groups`: its endpoints keep them, and its router mounts them on its own groups. */
function groupOf<Prefix extends string>(groups: readonly EndpointGroupStep[]): EndpointGroup<Prefix> {
  const prefix = groups.map(each => each.prefix).join('')
  const write = (method: HttpMethod, path: string, spec: EndpointSpec<string, any, any, unknown>): Endpoint => ({
    ...endpointOf(method, `${prefix}${path}`, spec),
    under: { groups, path },
  })
  return { ...verbs<Prefix>(write), group: (own, options = {}) => groupOf([...groups, { prefix: own, options }]) }
}

/** What a context's API is: the endpoints it serves, which its router mounts and its apps call by its type. */
export type Api = readonly Endpoint<any, any, any>[]
