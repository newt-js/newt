import type { DatabaseKind } from '../../stores/store-databases'

const TEST_DATABASE = `- \`src/test-database.ts\`: the database of the modules' tests, in memory; with \`TEST_DATABASE_URL\`
  (a server where they may create and drop databases), a new one there per test, with the context's migrations.
`

const MIGRATIONS_RULE = `A table changes only through a migration: a change to a module's schema needs the next pair in its context's
\`migrations/\`, \`<number>_<module>_up.sql\` and \`<number>_<module>_down.sql\` (the table is \`<module>\` in snake_case), the number one above the highest there.
`

/** How a schema change reaches its table, and which tests see it. */
const migrationsRule = (database: DatabaseKind) => {
  if (database === 'memory') return ''
  if (database === 'sqlite') return `${MIGRATIONS_RULE}The tests run them.\n`
  return `${MIGRATIONS_RULE}The tests run in memory and miss them, unless \`TEST_DATABASE_URL\` is set.\n`
}

export const agentsMd = (database: DatabaseKind) => `# Agents

A backend built with newt (@newt-js/core), on Bun.

## Layout

- \`src/index.ts\`: the backend, \`startBackend\`: opens the contexts and serves them, with \`GET /health-check\`;
  run as \`bun src/index.ts\`, it starts on \`PORT\` (from \`.env\`).
  Tests start it with \`startBackend(0, { data: 'memory' })\`: databases, files and cluster in memory, sqlite with its migrations.
- \`src/auth.ts\`: \`authenticate\`, who calls the backend, for every context's router.
- \`src/contexts/contexts.ts\`: the list of contexts the backend opens.
${database === 'postgres' || database === 'mysql' ? TEST_DATABASE : ''}- \`src/contexts/<context>/\`: one folder per bounded context. Its \`<context>.context.ts\` opens its own data with
  \`openData\`, its database (\`sqlite()\`, \`postgres()\`…) and its files (\`localFiles()\`…) as \`.env\` says, and its \`initialize\`
  builds its modules, each in \`modules/<module>/\` with its \`<module>.module.ts\`; their routes under \`/<context>/api/\`.
  Modules that belong together share a prefix in their name: \`oauth-authorization\`, \`oauth-signing-key\`.
  A context holds each module in a field: \`private\` by default, \`public\` once it publishes it (\`newt publish\`);
  another context reaches only the modules it publishes.

## Sign-in

Every route is private: without a session it answers 401, and a route takes \`{ public: true }\` to need none.
\`src/auth.ts\` says who is calling, for every context; it signs no one in until it is written.
Read a session cookie or a bearer token there and return \`{ userId }\`, or \`null\`:
\`@newt-js/core/http\` has \`bearerAuthenticator\`, \`setSessionCookie\`, \`readSessionCookie\` and \`clearSessionCookie\`:
a session cookie is \`__Host-\` when it can be, so read it with \`readSessionCookie\`, never by its name.

## Nested routes

A route under one thing of another module (the notes of a folder) is of the module it reads or changes, and hangs from the other's
group, \`deps.folder.routes.one.get('/notes', …)\`: it never writes \`/folders/:folderId\` again. A module that hangs from another
makes its own group from that one, \`return { one: deps.folder.routes.one.group('/notes/:noteId') }\`.

## Who may go on

Who may enter a path, and all that hangs from it (a workspace only its members), is said once, in the context's \`initialize\`,
after its modules: \`router.guard('/workspaces/:workspaceId', async request => { … })\`. It throws to refuse, and covers the
routes of every module there. Use it whenever one module would need another that already uses it, only to check who calls:
never a function handed to a module, a group with the check in another module's routes, nor a check repeated route by route.
One action's own rule (only an admin renames it) is checked in its use case.

## What belongs to one account

Data of different accounts (workspaces, teams, customers) in one database is kept apart by a scope, never by a filter that each
use case has to remember. A module whose rows are all of one account keeps that account's id and has a scoped repository:
\`{ scope: { field: 'workspaceId', current: currentWorkspaceId } }\`. Every read adds it, and a save of another's row throws.
- The scope is the context's, next to its modules, in \`src/contexts/<context>/scopes/workspace-scope.ts\`:
  \`defineScope<string>('workspace')\`, and a \`currentWorkspaceId()\` that throws outside any.
- The group of routes under the account enters it, with its middleware: \`router.group('/workspaces/:workspaceId',
  { middleware: (request, next) => workspaceScope.run(request.params.workspaceId, next) })\`. Who may enter is the guard's, which
  runs before, and enters it only to ask: a scope checks no one.
- Its use cases and filters take no \`workspaceId\`. A scope does not reach a subscription's worker: it enters the one its event says, with \`run\`.
  A flow carries every scope it was deferred in.
- A read across accounts says so (the workspaces I am in): \`{ everyScope: true }\`. \`{ scope: 'none' }\` is for what is of no
  account, or is nearly always found from outside it (an invitation, by its link).

## Rules

newt's lint holds the rules of the code: run it after every change and fix what it says.
An entity holds only what its rules need at the same instant. What grows with use, or is listed on its own, is a module
of its own with the id of the other, never an array inside it, even when a rule relates them: the one acted on is saved,
and the other follows by a worker or a flow. An array is for few parts, with its \`.max()\`.
${migrationsRule(database)}
## Modules working together

- A module reads another through its use cases (\`this.deps.folder.get(id)\`).
- It reacts to what another did with a subscription in its own workers: \`notes.on(deps.folder.events.deleted, 'deleteInFolder', …)\`.
- It never reacts to its own events: they are for the others. What its own save should also do, to itself or to a
  module that cannot use it, it defers in that save as a flow, each step a use case (one module saved per step):
  \`persist(note, { defer: [this.flow(this.countInFolder, { folderId }, { key })] })\`, with a
  private \`@Flow()\` method that reads and writes only inside its steps, each named once. A key makes the saves of one
  thing made together run it once: for a flow that reads what it needs, as a count.
## Commands

- \`bun run dev\`: the backend, restarted on every change.
- \`bun run test\`, \`bun run typecheck\`, \`bun run lint\`: tests, types and newt's lint. All three must pass.
- \`bunx newt --help\`: what newt's command line can add to this backend. Before \`bun install\`, \`bunx @newt-js/cli --help\`: npm's \`newt\` is another package.
- \`--dry-run\` says what a command would change, writing nothing. \`--json\` prints
  \`{ dryRun, files: [{ path, status, note? }], warnings, nextSteps }\`, or \`{ error }\` with exit code 1;
  paths are from where it runs.
`
