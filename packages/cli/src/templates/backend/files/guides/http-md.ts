/** docs/newt/http.md: endpoints, a context's API, sign-in, guards and the data of one account. */
export const HTTP_MD = `# HTTP: endpoints, sign-in, guards and accounts

## Endpoints

A module's endpoints are in \`<module>.api.ts\`. \`bunx newt add route work/note archive\` adds one that calls a use
case (\`POST /notes/:id/archive\` by default; \`--method\` and \`--path\` change it) and its test. An endpoint says its
method and path, the schemas of what it takes, and a handler that calls one use case and gives what it answers:

\`\`\`ts
// note.api.ts; note.module.ts builds it in its constructor: this.api = noteApi(this)
export function noteApi(notes: Note_Module) {
  return {
    endpoints: [
      endpoint.post('/notes', {
        body: NoteCreateInput,
        status: 201,
        handler: ({ body }) => notes.create(body),
      }),
      endpoint.get('/notes', {
        query: PageQuery,
        handler: ({ query }) => notes.paginate({}, query),
      }),
      endpoint.patch('/notes/:noteId', {
        body: NoteUpdateInput.omit({ id: true }),
        handler: ({ params, body }) => notes.update({ id: params.noteId, ...body }),
      }),
    ],
    collection: group('/notes'),
    item: group('/notes/:noteId'),
  }
}
\`\`\`

- Paths are under the context's prefix: \`/notes\` answers at \`/work/api/notes\`. Never repeat the context's name.
- \`body\` and \`query\` are zod schemas, parsed before the handler, which gets them typed: an input that is not valid
  answers 400 with its issues. Give \`body\` the use case's input schema; never read \`request.json()\` by hand.
- \`params\` are the path's, typed from it. \`PageQuery\` is a page's \`size\` and \`cursor\`, parsed into the page its
  use case takes: extend it with a list's filters, \`({ query: { q, ...page } }) => notes.search(q, page)\`.
  \`request\` is the request itself, for its cookies. A key repeated in the query keeps its last value, and a number
  field takes \`z.coerce.number()\`, since a query is text.
- What the handler gives is answered as JSON, with \`status\` (200 by default); nothing, a 204. A \`Response\` of its own
  is answered as it is, and its clients cannot call that endpoint: only for what JSON can't say, a redirect or a body
  that is not JSON. The cookies it sets and \`cache-control: no-store\` come on every answer from the router.
- An endpoint never catches errors: newt answers each with its status (see [modules.md](modules.md#errors)).
- An endpoint only reads and calls. Composing several modules is for workers and flows.
- \`GET\` never changes anything: newt checks the origin of \`POST\`, \`PUT\`, \`PATCH\` and \`DELETE\` only.

## A context's API

\`src/contexts/<context>/<context>.api.ts\` joins its modules' endpoints, and its context mounts them in its
constructor, \`base.router.mount(workApi(modules))\`. \`newt add module\` adds each module to it:

\`\`\`ts
// work.api.ts
export function workApi({ note, workspace }: {
  note: Note_Module,
  workspace: Workspace_Module,
}) {
  return [...note.api.endpoints, ...workspace.api.endpoints]
}

export type WorkApi = ReturnType<typeof workApi>
\`\`\`

Its apps call it by that type alone, with \`apiClient<WorkApi>\` (see [front.md](front.md)).

## Endpoints under another module's

The notes of a workspace answer at \`/workspaces/:workspaceId/notes\`. That endpoint is \`note\`'s, and it is written on
the group \`workspace\`'s api offers, never writing \`/workspaces/:workspaceId\` again: \`item\` for one of its things,
\`collection\` for its path itself.

\`\`\`ts
// note.api.ts, once note uses workspace (newt add deps work/note workspace): this.api = noteApi(this, deps)
export function noteApi(notes: Note_Module, deps: Note_Deps) {
  return {
    endpoints: [
      deps.workspace.api.item.get('/notes', {
        query: PageQuery,
        handler: ({ query }) => notes.paginate({}, query),
      }),
    ],
    collection: deps.workspace.api.item.group('/notes'),
    item: deps.workspace.api.item.group('/notes/:noteId'),
  }
}
\`\`\`

A handler there reads \`params.workspaceId\`, typed. A module under \`note\` writes its endpoints on \`deps.note.api.item\`.
A module's own id is named as its \`item\` names it, \`:noteId\`, in its own endpoints too. A path under a module of
another context is not on its group: that context publishes the module (\`newt publish\`), and the endpoint is written
by hand.

- \`bunx newt add route work/note archive --path /workspaces/:workspaceId/notes/:id/archive\` writes it on that group,
  once \`note\` uses \`workspace\`.
- The endpoints \`newt add module\` wrote are at the API's root: move them to the group, \`collection\` and \`item\`
  included.

## Sign-in

Every endpoint is private: without a session it answers 401. One anyone may call says \`public: true\`; one that
writes also takes a rate limit, defined from the context's base, which the module hands its api. An api function takes
the module, then its deps, then the base, \`(notes, deps, base)\`, as \`newt add deps\` writes them:

\`\`\`ts
// note.module.ts: this.api = noteApi(this, base)
export function noteApi(notes: Note_Module, { rateLimits }: ContextBase) {
  const shares = rateLimits.define('note.shares', { limit: 20, windowMs: 60_000 })
  return {
    endpoints: [
      endpoint.post('/shared-notes', {
        public: true,
        rateLimit: { limit: shares, by: 'ip' },
        body: NoteShareInput,
        handler: ({ body }) => notes.share(body),
      }),
    ],
    …
\`\`\`

With newt's auth (\`bunx newt add auth\`), each context signs its people in through it, by its own session: see
[contexts.md](contexts.md#auth). Without it, it is as follows.

\`src/auth.ts\` says who calls, for every context: it returns \`{ userId }\`, or \`null\`. It signs no one in until it is
written, so every private endpoint answers 401 outside the tests. Read a session cookie or a bearer token there:

\`\`\`ts
import type { Authenticator }  from '@newt-js/core/http'
import { readSessionCookie }   from '@newt-js/core/http'

export const authenticate: Authenticator = async request => {
  const session = readSessionCookie(request, 'session', { secure: true })
  const userId = session ? await userOfSession(session) : null
  return userId ? { userId } : null
}
\`\`\`

- \`setSessionCookie(request, 'session', token, { secure: true, maxAgeSeconds })\` sets it, \`clearSessionCookie\` clears it.
  The cookie is named \`__Host-session\` when it can be: read it with \`readSessionCookie\` and the same options,
  never by its name.
- For \`Authorization: Bearer <token>\`: \`export const authenticate = bearerAuthenticator(async token => …)\`.
- In a use case, \`currentActor().userId\` is who calls; \`findCurrentActor()\` is \`undefined\` on a public endpoint.

## Who may go on: guards

Who may enter a path and everything under it (a workspace, only its members) is said once, in the context's
\`initialize\`, after its modules:

\`\`\`ts
// work.context.ts
const workspace = Workspace_Module.initialize(base)
const member = WorkspaceMember_Module.initialize(base, { workspace })
base.router.guard('/workspaces/:workspaceId', async request => {
  await member.current(request.params.workspaceId)
})
\`\`\`

It throws to refuse (a 404 or a 403 error). It is also where a path under one thing that does not exist answers 404,
for every module under it: \`await workspace.get(request.params.workspaceId)\`. A guard covers the endpoints of every module under that path. Use a guard
whenever a module would need another that already uses it, only to check who calls: never a function handed to a
module, nor a check repeated endpoint by endpoint. One action's own rule (only an admin renames it) is checked in its use case.
A guard protects endpoints, not use cases: a worker calls them without it.

## Data of one account

Data of different accounts (workspaces, teams, customers) in one database is kept apart by a scope, never by a filter
each use case has to remember.

1. The scope is the context's, in \`src/contexts/<context>/scopes/workspace-scope.ts\`:

   \`\`\`ts
   import { defineScope } from '@newt-js/core'

   export const workspaceScope = defineScope<string>('workspace')

   export function currentWorkspaceId(): string {
     const id = workspaceScope.get()
     if (!id) {
       throw new Error('No workspace in scope')
     }
     return id
   }
   \`\`\`

2. A module whose rows are all of one account keeps its id (\`workspaceId\`, with its column) and a scoped repository:
   \`super(base, records, { scope: { field: 'workspaceId', current: currentWorkspaceId } })\`. Every read adds it, and a
   save of another account's row throws.
3. The account's \`item\` group enters it, with its middleware, for every endpoint written on it. The guard runs before it:

   \`\`\`ts
   item: group('/workspaces/:workspaceId', {
     middleware: (request, next) => workspaceScope.run(request.params.workspaceId, next),
   }),
   \`\`\`

4. Its use cases take no \`workspaceId\`: they read it with \`currentWorkspaceId()\`, and check it with the module's own
   value object: \`new WorkspaceId(currentWorkspaceId())\`.

- Workers and tasks run in no scope: a worker enters the one its event says, with \`workspaceScope.run\`.
  A flow carries every scope it was deferred in.
- A read across accounts says so (the workspaces I am in): \`find(criteria, { everyScope: true })\`.
- \`scope: 'none'\` is for rows of no account, or found from outside it (an invitation, by its link).
- Tests call scoped use cases inside \`workspaceScope.run(id, () => …)\` (see [testing.md](testing.md)).

## More

An endpoint's options, beside \`body\`, \`query\`, \`status\` and \`handler\`: \`public\`, \`rateLimit\`, \`maxBodyBytes\`
(1 MiB by default), \`cors\`, \`crossOrigin\`, \`idempotency\` (\`POST\` only), \`onError\`. A group takes the same options,
and a \`middleware\`, for all its endpoints; \`group.group('/path')\` is a group under it.
`
