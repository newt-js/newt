/** docs/newt/http.md: routes, sign-in, guards and the data of one account. */
export const HTTP_MD = `# HTTP: routes, sign-in, guards and accounts

## Routes

A module's routes are in \`<module>.routes.ts\`. \`bunx newt add route work/note archive\` adds one that calls a use case
(\`POST /notes/:id/archive\` by default; \`--method\` and \`--path\` change it) and its test. A route reads the request,
calls one use case, and answers:

\`\`\`ts
router.post('/notes', async request => {
  const created = await notes.create(await bodyOf(request))
  return Response.json(created, { status: 201 })
})
router.get('/notes', async request => {
  return Response.json(await notes.paginate({}, pageRequestFrom(request)))
})
\`\`\`

- Paths are under the context's prefix: \`/notes\` answers at \`/work/api/notes\`. Never repeat the context's name.
- \`bodyOf(request)\` is the JSON body as it came: the use case parses it with its schema. Never cast it to a type.
- \`pageRequestFrom(request)\` reads \`?size=\` and \`?cursor=\`; \`queryOf(request)\` the rest of the query string;
  \`request.params.id\` the path's params, typed from the path.
- A route never catches errors: newt answers each with its status (see [modules.md](modules.md#errors)).
- A route only reads and calls. Composing several modules is for workers and flows.
- \`GET\` never changes anything: newt checks the origin of \`POST\`, \`PUT\`, \`PATCH\` and \`DELETE\` only.

## Routes under another module's

The notes of a workspace answer at \`/workspaces/:workspaceId/notes\`. That route is \`note\`'s, and it hangs from the
group \`workspace\` offers, never writing \`/workspaces/:workspaceId\` again:

\`\`\`ts
// workspace.routes.ts returns its groups; the module keeps them in this.routes
return { one: router.group('/workspaces/:workspaceId') }

// note.routes.ts, once note uses workspace (newt add deps work/note workspace)
const inWorkspace = deps.workspace.routes.one
inWorkspace.get('/notes', async request => Response.json(await notes.paginate({}, pageRequestFrom(request))))
return { one: inWorkspace.group('/notes/:noteId') }
\`\`\`

\`request.params.workspaceId\` is typed there. A module that hangs from \`note\` hangs from \`deps.note.routes.one\`.

- \`bunx newt add route work/note archive --path /workspaces/:workspaceId/notes/:id/archive\` writes it on that group,
  once \`note\` uses \`workspace\`.
- The routes \`newt add module\` wrote are on \`router\`: move them to the group, \`return\` included.
- Keep \`router\` in the head of the routes function even when nothing uses it: newt's commands find the function by it.

## Sign-in

Every route is private: without a session it answers 401. A route anyone may call takes \`{ public: true }\`; one that
writes also takes a rate limit, defined from the context's base, which the module hands its routes function:

\`\`\`ts
// note.module.ts: this.routes = registerNoteRoutes(router, this, base.rateLimits)
const tries = rateLimits.define('note.shares', { limit: 20, windowMs: 60_000 })
router.post('/shared-notes', handler, { public: true, rateLimit: { limit: tries, by: 'ip' } })
\`\`\`

With newt's auth (\`bunx newt add auth\`), each context signs its people in through it, by its own session: see
[contexts.md](contexts.md#auth). Without it, it is as follows.

\`src/auth.ts\` says who calls, for every context: it returns \`{ userId }\`, or \`null\`. It signs no one in until it is
written, so every private route answers 401 outside the tests. Read a session cookie or a bearer token there:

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
- In a use case, \`currentActor().userId\` is who calls; \`findCurrentActor()\` is \`undefined\` on a public route.

## Who may go on: guards

Who may enter a path and everything under it (a workspace, only its members) is said once, in the context's
\`initialize\`, after its modules:

\`\`\`ts
// work.context.ts
const workspace = Workspace_Module.initialize(base, router)
const member = WorkspaceMember_Module.initialize(base, router, { workspace })
router.guard('/workspaces/:workspaceId', async request => {
  await member.current(request.params.workspaceId)
})
\`\`\`

It throws to refuse (a 404 or a 403 error). It is also where a path under one thing that does not exist answers 404,
for every module under it: \`await workspace.get(request.params.workspaceId)\`. A guard covers the routes of every module under that path. Use a guard
whenever a module would need another that already uses it, only to check who calls: never a function handed to a
module, nor a check repeated route by route. One action's own rule (only an admin renames it) is checked in its use case.
A guard protects routes, not use cases: a worker calls them without it.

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
3. The group of routes under the account enters it, with its middleware. The guard runs before it:

   \`\`\`ts
   const one = router.group('/workspaces/:workspaceId', {
     middleware: (request, next) => workspaceScope.run(request.params.workspaceId, next),
   })
   \`\`\`

4. Its use cases take no \`workspaceId\`: they read it with \`currentWorkspaceId()\`, and brand it with the module's own
   value object before handing it to another module: \`WorkspaceId.from(currentWorkspaceId())\`.

- Workers and schedules run in no scope: a subscription enters the one its event says, with \`workspaceScope.run\`.
  A flow carries every scope it was deferred in.
- A read across accounts says so (the workspaces I am in): \`find(criteria, { everyScope: true })\`.
- \`scope: 'none'\` is for rows of no account, or found from outside it (an invitation, by its link).
- Tests call scoped use cases inside \`workspaceScope.run(id, () => …)\` (see [testing.md](testing.md)).

## More

Route options: \`public\`, \`rateLimit\`, \`maxBodyBytes\` (1 MiB by default), \`cors\`, \`idempotency\` (\`POST\` only),
\`onError\`. A group takes the same options, and a \`middleware\`, for all its routes.
`
