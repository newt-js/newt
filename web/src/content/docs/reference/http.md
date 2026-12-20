---
title: HTTP API
description: Everything @newt-js/core/http exports, with its options and defaults.
sidebar:
  order: 2
---

`@newt-js/core/http` is the part of newt that turns HTTP requests into calls to your use cases and runs your contexts on a Bun server. You need this page when you write endpoints or change how the server starts. For the ideas behind it, read [HTTP and endpoints](/concepts/http/).

```ts
import { endpoint }        from '@newt-js/core/http'
import { group }           from '@newt-js/core/http'
import { PageQuery }       from '@newt-js/core/http'
import { pageRequestFrom } from '@newt-js/core/http'
import { HttpRouter }      from '@newt-js/core/http'
import { runContexts }     from '@newt-js/core/http'
import { siteOf }          from '@newt-js/core/http'
```

## Endpoints

A module declares its endpoints in `<module>.api.ts`, its context joins them in `<context>.api.ts`, and the context's router mounts them: see [HTTP and endpoints](/concepts/http/#an-endpoint).

### endpoint

`endpoint.get`, `.post`, `.put`, `.patch` and `.delete`: `(path, spec: EndpointSpec) => Endpoint`. An endpoint at that method and path, at the API's root.

```ts
endpoint.patch('/tasks/:id', {
  body: TaskRenameInput.omit({ id: true }),
  handler: ({ params, body }) => tasks.rename({ id: params.id, ...body }),
})
```

`EndpointSpec` is every [route option](#route-options) plus:

| Field | Type | Default | Meaning |
|---|---|---|---|
| `body` | zod schema | none | Parses the JSON body before the handler. Not valid → 400 `validation` with its issues. |
| `query` | zod schema | none | Parses the query string, an object of strings, before the handler. |
| `status` | `number` | 200, or 204 without an answer | The status of the answer. |
| `handler` | `(input: EndpointInput) => Output \| Promise<Output>` | required | Calls the use cases. What it returns is answered as JSON; `undefined`, with no body. A `Response` of its own is answered as it is, and is left out of the API's type for its clients. |

`EndpointInput<Path, Query, Body>` is `{ params, query, body, request }`: the path's params, typed from it, the query and the body parsed by their schemas (`undefined` without one), and the [`HttpRequest`](#httprequest) itself.

### group

`group(prefix, options?: GroupOptions<Prefix>) => EndpointGroup<Prefix>`. Endpoints under a common path: the group has the same verbs as `endpoint`, whose paths go under its prefix and whose handlers get its params too, and `group(prefix, options?)`, a group under it. Its options are those of [`HttpGroup`](#httpgroup), `middleware` included, for every endpoint written on it.

```ts
const item = group('/tasks/:taskId')
item.get('/comments', { handler: ({ params }) => comments.ofTask(params.taskId) }) // GET /tasks/:taskId/comments
```

A module's api returns its groups, `collection` and `item`, for the modules under it to write their endpoints on: see [Nested resources](/concepts/services-and-deps/#nested-resources).

### Api

`Api = readonly Endpoint[]`: a context's API, what `<context>.api.ts` returns and `router.mount` takes. Its type, `ReturnType<typeof tasksApi>`, is what its apps' `apiClient` is typed from (see [@newt-js/angular](/reference/angular/)). Each `Endpoint` keeps its method, its path, its route and its options.

## HttpRouter

The routes of one context. Each context gets its own router: its [`ContextBase`](/reference/core/#contextbase) makes it at its site's API path and host, with the `routes` options it is given, its database and its clock, and keeps it as `base.router`.

```ts title="src/contexts/tasks/tasks.context.ts"
const site = siteOf('tasks')
const base = await ContextBase.open({
  name: 'tasks',
  platform,
  place,
  site,
  database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
  storage: localFiles(),
})
base.router.authenticateWith(authenticate)
```

### Constructor options

`new HttpRouter(options?: HttpRouterOptions)`. `HttpRouterOptions` is every [route option](#route-options) (used as the default of each route) plus:

| Option | Type | Default | Meaning |
|---|---|---|---|
| `prefix` | `string` | `'/api'` | Put before every path. A context's router takes its site's API path, `/<context>/api` unless the site says otherwise. `''` for none. |
| `host` | `string` | none | The context's own host, when it answers at one: `publicUrl()` is there, not at `PUBLIC_URL`. |
| `database` | `Pick<Database, 'records'>` | none | Keeps the answers of idempotent routes (table `newt_idempotency_key`). Required if any route is idempotent. A context's base gives its router its own database. |
| `clock` | `Clock` | system clock | The time idempotency keys expire by. |

### Methods

| Member | Signature | What it does |
|---|---|---|
| `prefix` | `readonly string` | The prefix given, or `'/api'`. |
| `host` | `readonly string \| undefined` | The host given. |
| `publicUrl` | `() => string` | Where its routes answer from outside, prefix included: at its `host`, with `PUBLIC_URL`'s scheme, or else at `PUBLIC_URL`. Read on each call. |
| `authenticateWith` | `(authenticator: Authenticator) => void` | Sets who signs requests in. Without it, every private route answers 401. |
| `guard` | `(path, guard: RouteGuard<Path>) => void` | Says who may go on at a path and under it: `guard` throws to refuse. Throws if no route is there, or if the path has a `*`. Given in the context's `initialize`, after its modules. See [Guards](/concepts/http/#guards). |
| `mount` | `(api: Api) => void` | Registers each endpoint of an API at its method and path, with its options; one written on a group, on that group of this router's. The context calls it in its constructor: `base.router.mount(tasksApi(modules))`. |
| `get` `post` `put` `patch` `delete` | `(path, route: HttpRoute<Path>, options?: RouteOptions) => void` | Registers a route by hand, as newt's storage and auth do. Throws if the same method and path are registered twice. |
| `group` | `(prefix, options?: GroupOptions<Prefix>) => HttpGroup<Prefix>` | Routes under a common path that share a middleware and options. |
| `answer` | `(request: Request) => Promise<Response> \| null` | Answers a request. `null` when no route matches and the path is outside the prefix. |
| `match` | `(request: Request) => PathPattern \| null` | The pattern of the route a request would reach. |
| `paths` | `() => string[]` | Every registered path, plus the prefix and `prefix/*`. |
| `largestBody` | `() => number` | The largest `maxBodyBytes` of its routes. |

`answer` is also how module tests call endpoints without a server:

```ts
const response = await router.answer(
  new Request(`http://backend.test/tasks/api/tasks/${id}`),
)
```

### Paths

| Piece | Example | Matches |
|---|---|---|
| Static | `/tasks` | That exact segment. |
| Parameter | `/tasks/:id` | One non-empty segment, read as `request.params.id` (URL-decoded). |
| Rest | `/files/*` | One or more segments. Only at the end. |

A path starts with `/` (or is `''`). When several routes match, the static segment wins over a parameter, and a parameter over `*`.

What the router answers on its own:

| Case | Answer |
|---|---|
| Path under the prefix with no route | 404, code `route_not_found` |
| Path known, method not registered | 405, code `method_not_allowed`, with an `Allow` header |
| `HEAD` on a path with `GET` | The `GET` answer without a body |
| `OPTIONS` on a route with `cors` | 204 with the CORS preflight headers |

This is the order of the checks a request goes through, from the router to your route:

```mermaid
flowchart TD
  request["Request"] --> path{"A route's path?"}
  path -->|"no, under the prefix"| notFound["404 route_not_found"]
  path -->|"no, outside the prefix"| none["null: the server tries its other routers, then its frontends"]
  path -->|"yes"| method{"Its method?"}
  method -->|"no"| other["HEAD runs GET, OPTIONS with cors 204, else 405"]
  method -->|"yes"| body["Body size and JSON checks"]
  body --> origin["Same-origin check, unless GET"]
  origin --> signIn["Sign-in, unless public"]
  signIn --> limits["Rate limits, guards, then idempotency for POST"]
  limits --> route["Your route"]
```

Any error thrown along the way becomes a response through the route's `onError`. [What every route does](#what-every-route-does) lists every step.

### RouteGuard

`RouteGuard<Path> = (request: HttpRequest<Path>) => void | Promise<void>`. It throws to refuse, and what it returns is not read.

### HttpGroup

`router.group(prefix, options?)` returns an `HttpGroup` with `get`, `post`, `put`, `patch`, `delete` and `group`, same signatures as the router. Each path is the group's prefix plus its own. Its options are its routes' [options](#route-options) plus `middleware`, which runs after sign-in and before the route:

```ts
const reports = router.group('/reports', {
  middleware: async (request, next) => {
    const response = await next()
    return response
  },
  maxBodyBytes: 64 * 1024,
})
reports.get('/overdue', async () => Response.json({ items: [] }))
```

A group of a group is under it: its path is both, its middleware runs after the outer one's, and it takes the outer one's options unless it says otherwise.

`Middleware<Prefix> = (request: HttpRequest<Prefix>, next: () => Promise<Response>) => Response | Promise<Response>`.

## Route options

`RouteOptions` go on an endpoint (or a route), a group or the router. An endpoint's own options win over its group's, and a group's over the router's. Rate limits add up instead: see [`rateLimit`](#rate-limits).

| Option | Type | Default | Meaning |
|---|---|---|---|
| `public` | `boolean` | `false` | Anyone may call it: no sign-in is asked. |
| `maxBodyBytes` | `number` | `1048576` (1 MiB) | Largest body accepted. Longer → 413. |
| `rateLimit` | `HttpRateLimit \| HttpRateLimit[] \| false` | none | Limits how often it is called. `false` removes the router's and group's. |
| `idempotency` | `true \| { ttlMs?: number } \| false` | `false` | A `POST` sent twice with the same `Idempotency-Key` runs once. |
| `cors` | `Cors` | none | Lets pages of other origins call it. |
| `crossOrigin` | `boolean` | `false` | Turns off the same-origin check for this route. |
| `onError` | `ErrorHandler` | `toErrorResponse` | Turns a thrown error into a response. |

```ts
router.put(`${path}/*`, request => storage.handler(request), {
  public: true,
  maxBodyBytes: 100 * 1024 * 1024,
})
```

### What every route does

Each registered route is wrapped, from the outside in:

1. Sets `cache-control: no-store` if the response has no `cache-control`.
2. Adds the cookies set on `request.cookies` to the response.
3. Adds CORS headers (when `cors` is set).
4. Checks the body size, reads JSON, and turns errors into responses.
5. Same-origin check, for every method but `GET` (unless `crossOrigin`).
6. Sign-in, unless `public`.
7. Rate limits.
8. The guards of its path.
9. Idempotency, only for `POST`.

### Same-origin check

A request that changes something (`POST`, `PUT`, `PATCH`, `DELETE`) is refused with 403 `cross_origin_refused` when it comes from a page of another origin, unless the route's `cors` allows that origin and the request carries no cookies. A request counts as same-origin when `Sec-Fetch-Site` is `same-origin` or `none`, when it has no `Origin` header, or when the `Origin` host equals the request's host.

### Cors

```ts
type Cors = {
  origin: '*' | string[]
  headers?: string[]
  expose?: string[]
  maxAge?: number
}
```

| Field | Default | Meaning |
|---|---|---|
| `origin` | — | `'*'` or the origins allowed. With a list, responses carry `Vary: origin`. |
| `headers` | none | Request headers allowed (`Access-Control-Allow-Headers`). |
| `expose` | none | Response headers the page may read (`Access-Control-Expose-Headers`). |
| `maxAge` | `86400` | Seconds a browser keeps the preflight answer. |

### Rate limits

```ts
type HttpRateLimit = {
  limit: RateLimit
  by?: 'actor' | 'ip' | ((request: HttpRequest) => string | null)
}
```

| `by` | Counts per |
|---|---|
| `'actor'` (default) | Signed-in user; the client IP when no one is signed in. |
| `'ip'` | Client IP (see `trustProxy` in [serve options](#serve-options)). |
| function | The key it returns; `null` skips this limit. |

You make a `RateLimit` with `base.rateLimits.define('<module>.<name>', { limit, windowMs })` (see [@newt-js/core](/reference/core/)). Limits of the router, the group and the route all apply; one with the same name counts once. Answers carry `ratelimit-limit` and `ratelimit-remaining` of the closest limit. Over the limit → 429 `too_many_requests` with a `retry-after` header in seconds.

```ts
const create = base.rateLimits.define('task.create', {
  limit: 10,
  windowMs: 60_000,
})
endpoint.post('/tasks', {
  body: TaskCreateInput,
  rateLimit: { limit: create },
  handler: ({ body }) => tasks.create(body),
})
```

### Idempotency

With `idempotency` on a `POST` route, a client can send an `Idempotency-Key` header. The first answer is kept and sent again to every retry with the same key.

| Rule | Value |
|---|---|
| Applies to | `POST` routes, with an `Idempotency-Key` header, from a signed-in user. Otherwise the route runs as usual. |
| Key is per | User + path + key. |
| Answer kept for | `ttlMs`, default 24 hours. |
| Replayed answer | Same status, body and main headers, plus `idempotent-replayed: true`. |
| Answers not kept | 5xx (the key is freed to retry). |
| Answers kept without body | Over 1 MiB, or `text/event-stream`: a retry gets 409 `idempotency_answer_not_kept`. |
| Same key, another body | 422 `idempotency_key_reused`. |
| Same key, first still running | 409 `idempotency_key_in_use`. |

:::caution
Registering an idempotent route throws when the router has no `database`, or when the route is `public`. A context's router has its database already: its `ContextBase` gives it. A router made by hand needs `database` in `new HttpRouter`.
:::

## Requests

### HttpRequest

```ts
type HttpRequest<Path extends string = string> = Request & {
  readonly params: ParamsOf<Path>
  readonly cookies: Bun.CookieMap
}
```

`params` is typed from the path: `'/tasks/:id'` gives `{ id: string }`. `HttpRoute<Path> = (request: HttpRequest<Path>) => Response | Promise<Response>`. `HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'`.

Inside a route, `request.json()` throws 415 `unsupported_media_type` when the `content-type` is not JSON (`application/json` or `application/*+json`), and 400 `malformed_body` when the JSON does not parse. `request.formData()` throws 400 `malformed_body` when it cannot be read.

### Input helpers

| Function | Signature | Returns |
|---|---|---|
| `bodyOf` | `(request: Request) => Promise<Unchecked>` | The JSON body, not checked yet, for a route written by hand. An endpoint takes `body` instead. |
| `queryOf` | `(request: Request) => Unchecked` | The query string as a plain object, for a route written by hand. An endpoint takes `query` instead. |
| `pageRequestFrom` | `(request: Request) => PageRequest` | `{ size, cursor }` from `?size=&cursor=`, for a route written by hand. `size` defaults to 20 and stays between 1 and 100. |
| `PageQuery` | zod schema | `size` and `cursor`, both optional, for a list's `query`: `PageQuery.extend({ q: z.string().optional() })`. It refuses neither, and parses them into the `PageRequest` a use case takes, as `pageRequestFrom` does: `({ query: { q, ...page } }) => tasks.search(q, page)`. |
| `clientIp` | `(request: Request) => string \| null` | The client's IP, as the server saw it (see `trustProxy`). |
| `requestHost` | `(request: Request) => string \| null` | The host asked for, lower-case (`X-Forwarded-Host` when trusted). |

`Unchecked` is `any`.

```ts title="src/contexts/tasks/modules/task/task.api.ts"
endpoint.get('/tasks', {
  query: PageQuery,
  handler: ({ query }) => tasks.paginate({}, query),
})
```

## Sign-in

| Export | Signature | What it does |
|---|---|---|
| `Authenticator` | `(request: HttpRequest) => Promise<Actor \| null>` | Says who calls. `null` means no one: private endpoints answer 401 `not_signed_in`. |
| `bearerAuthenticator` | `(verify: (token: string) => Promise<Actor \| null>) => Authenticator` | Reads `Authorization: Bearer <token>` and passes the token to `verify`. |
| `setSessionCookie` | `(request, name, value, { secure, maxAgeSeconds, path?, domain? }) => void` | Sets an `HttpOnly`, `SameSite=Lax` cookie. `path` defaults to `/`. It is named `__Host-<name>` when it can be: `secure`, at path `/` and with no `domain`. |
| `readSessionCookie` | `(request, name, { secure, path?, domain? }) => string \| null` | The value of that cookie, read with the same options; `null` when the browser sent none. |
| `clearSessionCookie` | `(request, name, { secure, path?, domain? }) => void` | Removes that cookie. |
| `sessionCookieName` | `(name, { secure, path?, domain? }) => string` | The name the cookie goes by: `__Host-<name>` or `name`. |
| `SessionCookieOptions` | `{ secure: boolean, maxAgeSeconds: number, path?: string, domain?: string | undefined }` | |

```ts title="src/auth.ts"
export const authenticate: Authenticator = async () => null
```

:::note
The `authenticate` that `newt init` writes in `src/auth.ts` returns `null` until you fill it in, so every route that is not `public` answers 401.
:::

See [Authentication](/guides/authentication/).

## Errors and status codes

A thrown error becomes a JSON response by its `kind`:

| `kind` | Status | Thrown by (examples) |
|---|---|---|
| `validation` | 400 | `ValidationError`, `MalformedBody` |
| `unauthorized` | 401 | `UnauthorizedError`, `NotSignedIn` |
| `forbidden` | 403 | `ForbiddenError`, `CrossOriginRefused` |
| `not_found` | 404 | `NotFoundError`, `RouteNotFound` |
| `method_not_allowed` | 405 | `MethodNotAllowed` |
| `conflict` | 409 | `ConflictError`, `IdempotencyKeyInUse`, `IdempotencyAnswerNotKept` |
| `too_large` | 413 | `PayloadTooLarge` |
| `unsupported_media_type` | 415 | `UnsupportedMediaType` |
| `unprocessable` | 422 | `IdempotencyKeyReused` |
| `too_many_requests` | 429 | `TooManyRequests` (adds `retry-after`) |

A zod error (`ZodError`) answers 400 with code `validation` and its `issues`. Any other error answers 500 `{ "error": "Something went wrong", "code": "internal" }` and is logged.

```ts
type ErrorBody = {
  error: string
  code: string
  params?: Record<string, unknown>
  issues?: unknown[]
}
```

```json
{ "error": "There is no such task", "code": "task.not_found" }
```

### Errors of this package

| Class | Status | `code` | `params` |
|---|---|---|---|
| `MalformedBody` | 400 | `malformed_body` | |
| `NotSignedIn` | 401 | `not_signed_in` | |
| `CrossOriginRefused` | 403 | `cross_origin_refused` | |
| `RouteNotFound` | 404 | `route_not_found` | `method`, `path` |
| `MethodNotAllowed` | 405 | `method_not_allowed` | `method`, `path` |
| `IdempotencyKeyInUse` | 409 | `idempotency_key_in_use` | |
| `IdempotencyAnswerNotKept` | 409 | `idempotency_answer_not_kept` | `status` |
| `PayloadTooLarge` | 413 | `payload_too_large` | `maxBytes` |
| `UnsupportedMediaType` | 415 | `unsupported_media_type` | |
| `IdempotencyKeyReused` | 422 | `idempotency_key_reused` | |

### Error functions

| Export | Signature | What it does |
|---|---|---|
| `toErrorResponse` | `(error: unknown) => Response` | The default `onError`, with the mapping of [Errors and status codes](#errors-and-status-codes). |
| `toOauthErrorResponse` | `(error, fallback: string, codes?: Record<string, string>) => Response` | Same mapping, but with an OAuth body `{ error, error_description }` and `cache-control: no-store`. `codes` maps your error codes to OAuth ones; `fallback` is used otherwise. |
| `statusOf` | `(kind: string) => number \| null` | The status of a `kind`, or `null`. |
| `ErrorHandler` | `(error: unknown, request: Request) => Response \| Promise<Response>` | The type of `onError`. |
| `handle` | `(route, onError?, maxBodyBytes?) => HttpRoute` | Wraps a route with the body checks and the error handler. The router does it for you. |

## Running contexts

### runContexts

`runContexts(contexts: ContextToRun[], options?: RunContextsOptions): RunningContexts` starts your contexts: their server, workers and scheduled tasks.

```ts title="src/index.ts"
const platform = new Platform()
const contexts = await openContexts(platform, data)
return runContexts(contexts, {
  platformWithoutContexts: platform,
  serve: { port, development: DEVELOPMENT },
})
```

`ContextToRun` is `Pick<BoundedContext, 'name' | 'base' | 'start' | 'stopWorker' | 'close'>`: the context each `open` returns. `runContexts` reads from its [`ContextBase`](/reference/core/#contextbase) what it serves:

| From the base | Meaning |
|---|---|
| `base.router` | Its routes, served by the shared server (`options.serve`), at its site's API path. |
| `base.apps` | Its apps, built elsewhere, each `{ path, app }` served at `path` under its site's app path: the folder it was built into, or the address of its dev server. Their pages get `<meta name="newt:app">` with the app's whole path and `<meta name="newt:api">` with its API's, so the frontend never guesses them. |
| `base.files` | Its folders served as they are, each `{ path, folder }` at `path` under its site's app path: a file that exists, a folder's `index.html` for a path that ends in `/` and a 301 to it without, and else a JSON 404. Dotfiles are never served, but in a `.well-known/` at the folder's root. |
| `base.site` | Where it answers: its host, its app path and its API path (see [Sites](#sites)). Without one given, `/<context>` and `/<context>/api` at any host. Two things at one path of one host throw, APIs, apps or files, of one context or of two: a path under another is fine, and the longest answers. A host given to a context answers before another's subdomains of its parent, `*.<host>`: `admin.x.com` before `x.com`'s. |

`RunContextsOptions`:

| Option | Type | Default | Meaning |
|---|---|---|---|
| `serve` | `Omit<ServeOptions, 'routers'>` | none | One server for every context's router. |
| `signals` | `boolean` | `true` | On `SIGINT` or `SIGTERM`, stop and end the process (exit code 1 if a step failed). |
| `stopTimeoutMs` | `number` | `8000` | How long the server and the workers get to finish before being forced. |
| `platformWithoutContexts` | `Platform` | none | The platform to use when there are no contexts yet. When there are, it must be theirs. |

`RunningContexts`:

| Member | Type | Meaning |
|---|---|---|
| `server` | `Bun.Server` | The shared server, when `serve` was given. |
| `context` | `(name: string) => ContextToRun` | One of its contexts, by its name. Throws when there is none. |
| `stop` | `() => Promise<void>` | Stops the server, then the workers, then closes the contexts (last one first). Throws an `AggregateError` if a step failed; the others still run. |

### Sites

Where a context answers. Each context gives its own to `ContextBase.open`, in the `open` of its `<context>.context.ts`:

```ts title="src/contexts/tasks/tasks.context.ts"
const site = siteOf('tasks')
const base = await ContextBase.open({ name: 'tasks', platform, place, site, /* ... */ })
```

```ts
type Site = {
  host?: string
  subdomains?: boolean
  app: string
  api: string
}
```

| Field | Meaning |
|---|---|
| `host` | Its own host, lower-case. Without one, it answers at any host. |
| `subdomains` | It answers at every subdomain of its host too. |
| `app` | The path of its app, `''` for the root. |
| `api` | The path of its API, its router's prefix. |

Without a `site`, a context's base takes `{ app: '/<context>', api: '/<context>/api' }`, at any host.

`siteOf(context: string, given?: Partial<Site>): Site` takes what `given` says, then `.env`'s `<CONTEXT>_HOST`, `<CONTEXT>_APP` and `<CONTEXT>_API` (the name upper-case, `-` as `_`), and else `/<context>` and `/<context>/api`. At a host of its own, its app is at the root unless it says. A path is `/` or plain segments, as for apps and files (see [Frontends](#frontends)), or it throws naming its variable; `'/'` is `''`. `runContexts` checks a site given by hand the same. To move them: `siteOf('tasks', { app: '/', api: '/api' })`.

### Serve options

`ServeOptions`, used by `runContexts` and by `serve(options): Bun.Server`:

| Option | Type | Default | Meaning |
|---|---|---|---|
| `port` | `number` | — (required) | Port to listen on. `0` picks a free one. |
| `routers` | `HttpRouter[]` | `[]` | Routers to serve. `runContexts` fills it. |
| `routes` | `Bun.Serve.Routes` | none | Extra Bun routes. |
| `frontend` | `string \| FrontendMount[]` | none | A built folder or a dev server's address, or several frontends by path. |
| `proxy` | `Record<string, string>` | none | Path → URL to forward to (for example a dev server). |
| `development` | `boolean` | `false` | Bun's development mode (detailed errors). |
| `health` | `boolean` | on in `runContexts`, off in `serve` | Serves `GET /health-check` for the whole backend, and `GET /<context>/health-check` for each context. Public. Answers `{"status":"ok"}`, or 503 `{"status":"stopping"}` while stopping. |
| `drainMs` | `number` | `0` | On stop, keep answering this long first (health already says `stopping`). |
| `trustProxy` | `number` | `0` | How many proxies in front to trust for `X-Forwarded-For` and `X-Forwarded-Host`. |
| `securityHeaders` | `Record<string, string \| null> \| false` | `SECURITY_HEADERS` | Headers added to every response that lacks them. `null` drops one; `false` drops all. |
| `hsts` | `boolean \| { maxAgeSeconds?, includeSubDomains?, preload? }` | off | Adds `Strict-Transport-Security`. `true` = one year. |
| `csp` | `Record<string, string[] \| null> \| false` | `CONTENT_SECURITY_POLICY` | Content-Security-Policy of built-folder frontends. |
| `maxBodyBytes` | `number` | `1048576` | Largest body the server takes; raised to the largest route's. |
| `idleTimeoutSeconds` | `number` | Bun's | Closes idle connections after this. |

:::tip
Behind a proxy or load balancer, set `trustProxy` to the number of proxies in front. With `0`, `clientIp` is the proxy's address, and every client shares the same rate limits by IP.
:::

Default security headers (`SECURITY_HEADERS`):

| Header | Value |
|---|---|
| `x-content-type-options` | `nosniff` |
| `referrer-policy` | `strict-origin-when-cross-origin` |
| `x-frame-options` | `DENY` |

### Frontends

```ts
type FrontendMount = {
  path: string
  app: string
}
```

Each app of a context (see [runContexts](#runcontexts)) is served as a `FrontendMount` at its path under its site's app path; `serve`'s `frontend` mounts others, at hosts no context has.

| `app` | Served as |
|---|---|
| `http://…` or `https://…` (a dev server) | Every request under `path` is forwarded to it, with `X-Forwarded-Host`, `-Proto` and `-For`. WebSockets are not forwarded. |
| any other `string` (a built folder) | Files of the folder. A path with no file gets `index.html`. Dotfiles are never served. No `index.html` → 503. Text is gzipped when the browser takes it. Every file goes with `Cache-Control: no-cache` and an `ETag`; a matching `If-None-Match` gets `304`. |

Paths start with `/`; two frontends at the same path throw, and the longest path that holds a request answers it. Routes of the routers win over frontends, and a path under a router's prefix that no route takes is a 404. See [Serving an app](/guides/app/).

A context's apps and files take part in the same longest-path rule beside its routers' prefixes. Their paths are `/` or segments of letters, digits and `- _ ~ . @ + ( ) ! $ & ' , ; =`, never `.` or `..`, nor anything to encode, `:` or `*`, or `runContexts` throws. An app or files at a path of its own answer its bare path with a 301 to it with its `/`, and a method other than `GET` or `HEAD` under it with a JSON 404, at any host.

HTML pages of a built folder get `x-frame-options: DENY` and a Content-Security-Policy. Its default (`CONTENT_SECURITY_POLICY`), to which `csp` adds or replaces directives (`null` removes one); hashes of inline scripts are added to `script-src`:

| Directive | Sources |
|---|---|
| `default-src` | `'self'` |
| `script-src` | `'self'` |
| `style-src` | `'self' 'unsafe-inline'` |
| `img-src` | `'self' data: blob:` |
| `font-src` | `'self' data:` |
| `connect-src` | `'self'` |
| `object-src` | `'none'` |
| `base-uri` | `'self'` |
| `frame-ancestors` | `'none'` |

`csp: false` sends only `frame-ancestors 'none'`.

## Other exports

| Export | Signature | What it does |
|---|---|---|
| `serve` | `(options: ServeOptions) => Bun.Server` | One server, without contexts. |
| `serveFrontend` | `(folder: string, csp?, base?, { development?, fallback? }) => (request: Request) => Promise<Response>` | Serves one built folder, as in [Frontends](#frontends). With `fallback: false`, a folder of files as they are: a folder asked for without its `/` gets a 301 to it, `.well-known/` is served, and a path with no file answers `null`. |
| `proxyTo` | `(target: string) => (request, server) => Promise<Response>` | Forwards a request to `target`, adding `X-Forwarded-Host`, `-Proto` and `-For`. |
| `withHeadersSet` | `(response, headers: Record<string, string \| null>) => Response` | A copy of the response with those headers set (`null` deletes). |
| `MAX_BODY_BYTES` | `1048576` | The default body limit. |
| `SECURITY_HEADERS`, `CONTENT_SECURITY_POLICY` | constants | The defaults of [Serve options](#serve-options) and [Frontends](#frontends). |
| `KeptAnswer` | type | A row of `newt_idempotency_key`. |

The package also exports the types of each section: `Api`, `Endpoint`, `EndpointSpec`, `EndpointInput`, `EndpointGroup`, `EndpointGroupStep`, `EndpointVerbs`, `EndpointTypes`, `Cors`, `Idempotency`, `HttpRateLimit`, `HttpRouterOptions`, `RouteOptions`, `HttpRequest`, `HttpRoute`, `HttpMethod`, `ParamsOf`, `Middleware`, `RouteGuard`, `GroupOptions`, `ErrorBody`, `ErrorHandler`, `Authenticator`, `SessionCookieOptions`, `Hsts`, `SecurityHeaders`, `ContentSecurityPolicy`, `FrontendMount`, `ServeOptions`, `RunContextsOptions`, `ContextToRun`, `RunningContexts`, `Site`, `Unchecked`.
