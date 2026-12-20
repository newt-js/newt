---
title: HTTP and endpoints
description: How a request reaches a use case, and what newt checks on the way.
sidebar:
  order: 13
---

An endpoint answers one HTTP method on one path, usually by calling a [use case](/concepts/use-cases/). Endpoints exist so the outside world can reach your app; the use cases stay free of HTTP. A context's endpoints are its API, and its apps call it typed from that API.

Every option named here is listed with its type and default in the [HTTP API reference](/reference/http/).

## An endpoint

Each module keeps its endpoints in `<module>.api.ts`. This is the task module of a generated project:

```ts title="src/contexts/tasks/modules/task/task.api.ts"
import { endpoint, group, PageQuery } from '@newt-js/core/http'
import { TaskCreateInput } from './task.contract'
import type { Task_Module } from './task.module'

export function taskApi(tasks: Task_Module) {
  return {
    endpoints: [
      endpoint.post('/tasks/:taskId/complete-task', {
        handler: ({ params }) => tasks.completeTask({ id: params.taskId }),
      }),
      endpoint.post('/tasks', {
        body: TaskCreateInput,
        status: 201,
        handler: ({ body }) => tasks.create(body),
      }),
      endpoint.get('/tasks', {
        query: PageQuery,
        handler: ({ query }) => tasks.paginate({}, query),
      }),
      endpoint.get('/tasks/:taskId', {
        handler: ({ params }) => tasks.get(params.taskId),
      }),
    ],
    collection: group('/tasks'),
    item: group('/tasks/:taskId'),
  }
}
```

The module builds it in its constructor, `this.api = taskApi(this)`, and keeps it in `readonly api`.

An endpoint says its method and path, the schemas of what it takes (`body`, `query`), and a handler. The handler gets `{ params, query, body, request }`, parsed and typed, and returns what is answered as JSON: with `status`, 200 by default, or `204` when it returns nothing. A `Response` of its own is answered as it is: only for what JSON can't say, a redirect or a body that is not JSON. The cookies it sets (`setSessionCookie`) and `cache-control: no-store` are added to every answer by the router. It does not catch errors: newt turns them into JSON answers (see [Errors](#errors)).

The function also returns the module's groups: `collection`, at `/tasks`, and `item`, at `/tasks/:taskId`, are where the modules that use `task` write their endpoints. See [Nested resources](/concepts/services-and-deps/#nested-resources).

## The context's API

`<context>.api.ts` joins the endpoints of its modules. `newt add module` adds each module to it:

```ts title="src/contexts/tasks/tasks.api.ts"
import type { Task_Module } from './modules/task/task.module'

export function tasksApi({ task }: {
  task: Task_Module,
}) {
  return [...task.api.endpoints]
}

export type TasksApi = ReturnType<typeof tasksApi>
```

The context mounts it in its constructor, right after `super(...)`: `base.router.mount(tasksApi(modules))`. Its [apps](/guides/app/) call it by the type `TasksApi` alone, with `apiClient<TasksApi>` from [`@newt-js/angular`](/reference/angular/).

## The router

Each context has one `HttpRouter`, `base.router`. Its `ContextBase` makes it at the `site` the context gives it, and the context mounts its API on it:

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

- **Prefix.** A context's router puts `/<context>/api` before every path: the endpoint `/tasks` answers at `/tasks/api/tasks`. Since each context has its own prefix, two contexts never take the same path. An endpoint never repeats its context's name, unless it is its module's plural, as `/tasks` of `task` (the [`route-context`](/reference/lint/#newtroute-context) rule checks it). A context's router takes its prefix from its site, `siteOf('<context>').api`, `/<context>/api` unless `.env` moves it; without a site, `/<context>/api` too: see [Where a context answers](/guides/deploy/#where-a-context-answers).
- **Database.** The router keeps the answers of [idempotency keys](#idempotency-keys) in the context's database: the context's `ContextBase` gives its router its database when it makes it.
- **Defaults.** Any [route option](#route-options) given to the context's base as `routes` applies to all its endpoints.

Methods: `get`, `post`, `put`, `patch`, `delete`, on `endpoint` and on a group. The router has the same methods, to register a route by hand (`router.get(path, request => Response, options)`), as newt's storage and auth do. Registering the same method and path twice throws.

## Paths and params

| Segment | Matches | Example |
|---|---|---|
| `tasks` | that exact text | `/tasks` |
| `:id` | any one non-empty segment, kept in `params.id` | `/tasks/:id` |
| `*` | one or more segments; only at the end | `/files/*` |

`params` is typed from the path: on `'/tasks/:id'` TypeScript knows `params.id` is a `string`. Values arrive URL-decoded. An endpoint written on a group gets its group's params too.

When several paths match, the more specific one wins: text beats `:param`, and `:param` beats `*`.

newt also answers these for you:

- `HEAD` on a path with a `GET` runs the `GET` and drops the body.
- `OPTIONS` on a path whose endpoint has [CORS](#cors) answers the preflight with `204`.
- Another method on a known path answers `405` with an `Allow` header.
- An unknown path under the prefix answers `404` with code `route_not_found`.

## Reading the request

An endpoint says what it takes with zod schemas, and newt parses them before its handler runs:

```ts
endpoint.get('/tasks', {
  query: PageQuery.extend({ q: z.string().optional() }),
  handler: ({ query: { q, ...page } }) => tasks.search(q, page),
})
endpoint.patch('/tasks/:id', {
  body: TaskRenameInput.omit({ id: true }),
  handler: ({ params, body }) => tasks.rename({ id: params.id, ...body }),
})
```

| The handler gets | What it is |
|---|---|
| `body` | The JSON body, parsed by the `body` schema. Give it the use case's input schema. |
| `query` | The query string, parsed by the `query` schema. |
| `params` | The path params. |
| `request` | The request itself, for its cookies and headers. |

A key repeated in the query keeps its last value, and a number field takes `z.coerce.number()`, since a query is text.

An input that does not match its schema answers `400` with code `validation` and its issues, before the handler runs. Without a schema, `body` and `query` are `undefined`.

Two helpers read the request itself:

| Helper | Gives |
|---|---|
| `pageRequestFrom(request)` | A page request from `?size=` and `?cursor=`: `size` defaults to 20, kept between 1 and 100. `PageQuery` is the schema of those two, for a list's `query` to extend, and parses them into the same page request. |
| `request.cookies` | The cookies, as a `Bun.CookieMap`. Cookies you `set` on it go out with the response. |

The body is checked before your code sees it:

- A JSON body wants `content-type: application/json` (or `application/*+json`). Anything else answers `415`.
- A body that is not valid JSON, or a form that cannot be read, answers `400` with code `malformed_body`.
- A body over the endpoint's limit answers `413` with code `payload_too_large`. The limit is 1 MiB by default; raise it with `maxBodyBytes`.

```ts
router.put('/files/*', request => storage.handler(request), {
  public: true,
  maxBodyBytes: 100 * 1024 * 1024,
})
```

:::tip
Parse the body with the use case's own input schema, so the endpoint and every other caller get the same checks. Never read `request.json()` by hand: the [`route-body-unchecked`](/reference/lint/#newtroute-body-unchecked) rule refuses it.
:::

## Who calls

Endpoints are private unless you say otherwise. Before a private endpoint runs, the router asks its authenticator who is calling:

```ts title="src/auth.ts"
import type { Authenticator } from '@newt-js/core/http'

export const authenticate: Authenticator = async () => null
```

- If it returns an actor (`{ userId }`), the endpoint runs as that [actor](/concepts/actor-and-scope/), and so do the use cases it calls.
- If it returns `null`, or the router has no authenticator, the endpoint answers `401` with code `not_signed_in`.

The generated authenticator signs no one in, so every private endpoint answers `401` until you write it. See [Authentication](/guides/authentication/) for session cookies and bearer tokens.

An endpoint that anyone may call takes `public: true`:

```ts
endpoint.get('/tasks/:id/badge', {
  public: true,
  handler: ({ params }) => tasks.badge(params.id),
})
```

## Route options

An endpoint takes them beside `body`, `query`, `status` and `handler`. Give the same options to a group, or to the context's base as `routes`, to make them the default.

| Option | What it does |
|---|---|
| `public` | Skips the authenticator. |
| `maxBodyBytes` | Body limit in bytes. 1 MiB by default. |
| `cors` | Lets pages of other origins call the endpoint. See [CORS](#cors). |
| `crossOrigin` | `true` turns off the [origin check](#origin-check). |
| `rateLimit` | One or more [rate limits](#rate-limits), or `false` for none. |
| `idempotency` | `true` (or `{ ttlMs }`) keeps answers by [idempotency key](#idempotency-keys). `POST` only. |
| `onError` | Your own `(error, request) => Response` instead of the [default error answers](#errors). |

An endpoint's options override its group's and router's. Rate limits add up instead (see [Rate limits](#rate-limits)).

## Groups and middleware

A group shares a path prefix and options, and its options can take a `middleware`. Without options, the group only puts its prefix before its endpoints. `group.group('/path')` is a group under it.

```ts
const reports = group('/reports', {
  middleware: async (request, next) => {
    const started = performance.now()
    const response = await next()
    console.log(request.method, request.url, performance.now() - started)
    return response
  },
})

reports.get('/overdue', { handler: () => tasks.find({}) })
```

`/overdue` answers at `/tasks/api/reports/overdue`. The router mounts each endpoint on its group. The middleware runs after newt's own checks (sign-in, rate limits, idempotency key) and around the endpoint: call `next()` to run it, or return your own `Response` to stop.

## Guards

A guard says who may go on at a path and under it. Give it to the router in the context's `initialize`, after its modules:

```ts title="src/contexts/tasks/tasks.context.ts"
const project = Project_Module.initialize(base)
const projectMember = ProjectMember_Module.initialize(base, { project })
base.router.guard('/projects/:projectId', async request => {
  await projectMember.current(request.params.projectId)
})
```

`projectMember.current` looks for the actor among the project's members and throws `ProjectNotFound` (404) when they are not one of them.

- **It covers** `/projects/:projectId` and every endpoint under it, whichever module declares it, before or after the guard. `request.params` has the params of the guard's own path.
- **It refuses by throwing.** The error answers as any [error](#errors). What it returns is not read, so a guard that returns something does not compile.
- **It runs** after sign-in and rate limits, and on public endpoints too, with no actor.
- **It leaves alone** an endpoint with a name of its own in place of a param: `/projects/mine` is not a `:projectId`.
- **It throws when no endpoint is at its path or under it**, so a typo never leaves a path open.

When several cover a path, they run in the order they were given.

### When to use one

When who may go on is known by a module that the path's own module cannot use. `projectMember` uses `project`, so `project` cannot ask it who the members are: that would be a cycle. A guard needs neither: the context knows both modules.

| You want to | Use |
|---|---|
| know who calls | the [authenticator](/guides/authentication/) |
| refuse everything under a path to those who may not enter | a guard |
| do something around some endpoints, such as [setting a scope](/concepts/actor-and-scope/#setting-a-scope-per-request) | a group's middleware |
| check one action (only an admin renames a project) | the use case |

A guard protects endpoints, not use cases: a worker or another module calls a use case without passing through it.

## What a request goes through

This is the order in which a request meets newt's checks before your endpoint runs:

```mermaid
flowchart TD
  R[Request] --> F{Path and method known?}
  F -->|no| N[404 or 405]
  F -->|yes| B[Body size limit]
  B --> O["Origin check (not GET)"]
  O --> S["Sign-in (private endpoints)"]
  S --> L["Rate limits, if any"]
  L --> G["Guards of its path, if any"]
  G --> I["Idempotency key (POST, if on)"]
  I --> M[Group middleware]
  M --> P["Body and query schemas"]
  P --> H[Your handler]
```

A check that fails stops the request there and answers its error, as described in the section "Errors". So a caller who is not signed in gets `401` before any rate limit counts it.

## Errors

When a handler throws, newt answers JSON with a status that comes from the error's kind: `400` for `validation`, `404` for `not_found`, `409` for `conflict`, and so on. The body has the error's message and code, and its params if it has any:

```json
{ "error": "Already done", "code": "task.already_done" }
```

A zod error answers `400` with code `validation` and the zod `issues`. Anything else answers `500` with code `internal`; the real error goes to the [log](/concepts/logs/), never to the client. [Errors](/concepts/errors/) has the full table of kinds and statuses, newt's own errors, and how to write yours.

Every answer from the router also gets `cache-control: no-store` unless the endpoint sets its own.

## Origin check

A browser sends cookies with every request to your site, even from a page on another site. To stop such a page from acting as your user, newt refuses `POST`, `PUT`, `PATCH` and `DELETE` requests that come from another origin, with `403` and code `cross_origin_refused`.

- Requests from your own pages pass.
- Requests with no `Origin` header (curl, other servers, mobile apps) pass.
- A request from another origin passes only if the endpoint's [CORS](#cors) allows that origin **and** it carries no cookies.
- `crossOrigin: true` turns the check off for an endpoint.

`GET` endpoints are never checked.

:::caution
A `GET` endpoint must not change anything. Use `POST`, `PUT`, `PATCH` or `DELETE` for changes, so the origin check protects them.
:::

## CORS

To let pages on other origins call your API, give the context's routes (`routes`) or the endpoint a `cors` option:

```ts title="src/contexts/tasks/tasks.context.ts"
const base = await ContextBase.open({
  // ...
  routes: { cors: { origin: ['https://newthub.app'] } },
})
```

| Field | Meaning | Default |
|---|---|---|
| `origin` | `'*'` or a list of allowed origins | required |
| `headers` | request headers the page may send | none |
| `expose` | response headers the page may read | none |
| `maxAge` | seconds the browser keeps the preflight answer | 86400 |

## Rate limits

A rate limit caps how many requests one caller makes in a time window. Define it on the context base, then give it to endpoints:

```ts
const creating = base.rateLimits.define('task.create', {
  limit: 20,
  windowMs: 60_000,
})

endpoint.post('/tasks', {
  body: TaskCreateInput,
  status: 201,
  rateLimit: { limit: creating },
  handler: ({ body }) => tasks.create(body),
})
```

A limit is named `<module>.<name>` and takes `limit` (requests) and `windowMs` (the window). `by` says who "one caller" is:

| `by` | Counts per |
|---|---|
| `'actor'` (default) | signed-in user, or IP for who is not signed in |
| `'ip'` | client IP |
| `(request) => string \| null` | your own key; `null` skips the limit for that request |

- Over the limit, the endpoint answers `429` with a `Retry-After` header.
- Under it, the answer carries `RateLimit-Limit` and `RateLimit-Remaining`.
- An endpoint's limits add to its group's and router's; `rateLimit: false` removes them all.

A public endpoint that writes (`POST`, `PUT`, `PATCH`, `DELETE`) must have a rate limit: the lint rule `route-public-rate-limit` refuses it without one. The module hands its api function the context's base, and the limit counts by IP. An api function takes the module, then its deps, then the base, `(tasks, deps, base)`, as `newt add deps` writes them:

```ts
// task.module.ts: this.api = taskApi(this, base)
export function taskApi(tasks: Task_Module, { rateLimits }: ContextBase) {
  const shares = rateLimits.define('task.shares', { limit: 20, windowMs: 60_000 })
  return {
    endpoints: [
      endpoint.post('/shared-tasks', {
        public: true,
        rateLimit: { limit: shares, by: 'ip' },
        body: TaskShareInput,
        handler: ({ body }) => tasks.share(body),
      }),
    ],
    collection: group('/tasks'),
    item: group('/tasks/:taskId'),
  }
}
```

The counters live in the platform's cluster, so they are shared by every instance when the cluster is shared. See [Jobs and workers](/concepts/jobs-and-workers/) for rate limits in general.

## Idempotency keys

A phone loses signal after sending "create task". Did it arrive? If the app sends it again, you get two tasks. An idempotency key fixes that: the client sends the same random `Idempotency-Key` header on every retry, and newt runs the request only once.

```ts
endpoint.post('/tasks', {
  body: TaskCreateInput,
  status: 201,
  idempotency: true,
  handler: ({ body }) => tasks.create(body),
})
```

- The first answer is kept in the context's database (table `newt_idempotency_key`) for a day; change it with `{ ttlMs }`.
- A retry with the same key gets the kept answer, with the header `Idempotent-Replayed: true`.
- The same key with another body answers `422`, code `idempotency_key_reused`.
- A retry while the first is still running answers `409`, code `idempotency_key_in_use`.
- Errors and `5xx` answers are not kept: a retry runs again.
- Answers over 1 MiB and event streams are not kept: a retry answers `409`, code `idempotency_answer_not_kept`.

Rules: `POST` only, private endpoints only (keys are kept per signed-in user, so newt throws if the endpoint is public), and the router needs the context's database, which its `ContextBase` gives it. A request without the header runs as usual.

## Sessions

Two helpers write a session cookie on `request.cookies`, `httpOnly` and `sameSite: 'lax'`:

```ts
setSessionCookie(request, 'session', token, {
  secure: true,
  maxAgeSeconds: 60 * 60 * 24 * 30,
})
clearSessionCookie(request, 'session', { secure: true })
```

`path` defaults to `/`. For tokens in an `Authorization: Bearer` header, `bearerAuthenticator(verify)` builds an authenticator from your `verify(token)`. [Authentication](/guides/authentication/) puts them together.

## Running the server

`runContexts` opens one Bun server for every context's router, starts their workers, and stops it all cleanly on `SIGINT` or `SIGTERM`:

```ts title="src/index.ts"
return runContexts(contexts, {
  platformWithoutContexts: platform,
  serve: { port, development: DEVELOPMENT },
})
```

The `serve` options you are most likely to touch:

| Option | What it does |
|---|---|
| `port` | The port. Required. |
| `health` | On unless `false`: answers `GET /health-check` for the whole backend, and `GET /<context>/health-check` for each context, with `{ "status": "ok" }`. It needs no sign-in. While stopping it answers `503` with `{ "status": "stopping" }`. |
| `drainMs` | On stop, keep serving this long first, so a load balancer sees the `503` and moves away. |
| `trustProxy` | How many proxies stand in front. With it, the client IP and host come from `X-Forwarded-For` and `X-Forwarded-Host`. Set it behind a proxy, or IP rate limits and the origin check see the proxy. |
| `maxBodyBytes` | Default body limit for the server. |
| `securityHeaders` | Headers added to every answer. By default `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`. `false` drops them; a `null` value drops one. |
| `hsts` | `true` adds `Strict-Transport-Security` for a year. |
| `csp`, `proxy` | The Content-Security-Policy of the contexts' apps, and paths forwarded to another server. A context's apps and files are served at their paths under `/<context>`: see [Serving an app](/guides/app/). |

:::danger
Set `trustProxy` only to the number of proxies you really have. With a higher number, a client can fake its IP in `X-Forwarded-For` and slip past IP rate limits.
:::

`runContexts` returns `{ server, context(name), stop() }`. The stop runs in order: the server finishes their requests, workers finish their jobs, contexts close.

The full list of `serve` and `runContexts` options is in the [HTTP API reference](/reference/http/).

## With the CLI

`newt add route` writes an endpoint that calls an existing use case, in `<module>.api.ts`, and a test for it:

```sh
newt add route tasks/task complete-task
```

By default it is a `POST` on `/<module plural>/:<module>Id/<use case>`, under the context's prefix. Pick another with `--method` and `--path`. A `--path` under another module's, as `--path /projects/:projectId/tasks/:taskId/complete`, writes the endpoint on that module's group, `deps.project.api.item`, once the module uses it (`newt add deps tasks/task project`). See [newt add route](/reference/cli/add-route/). A path under a module of another context is written by hand: that context publishes the module (`newt publish`), and no group of it is at hand.
