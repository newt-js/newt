import type { Stores } from '../../../stores/stores'

const TEST_DATABASE = "src/test-database.ts            the database of the modules' tests\n"

/** docs/newt/README.md: how to work on a newt backend, and the guides beside it to read for each task. AGENTS.md sends agents here. */
export function readmeMd({ database }: Stores): string {
  const parts = { testDatabaseLine: database === 'postgres' || database === 'mysql' ? TEST_DATABASE : '' }
  return `# newt

A backend built with newt (\`@newt-js/core\`), on Bun. newt splits it into contexts, each with its own database,
and each context into modules: one kind of thing (a note, a workspace) with its entity, use cases, routes and table.
Its lint, its types and its tests are the rails: when all three pass, the code is as newt wants it.

## How to work

1. **Make each piece with newt's command line**, never by hand: it writes the files, wires them in and adds their tests.
   \`bunx newt <command> --dry-run\` shows what it would change.
2. **Do the "Next steps" it prints.** They are part of the change, not tips: an event no entity method tracks or a
   use case whose entity method nobody writes does nothing.
3. **Write the rule in the entity**, in a method that checks, calls \`this.change(…)\` and tracks its events; the use case
   reads the entity, calls that method and saves it with \`persist\`.
4. **A field of the entity needs its column**: the next migration pair in the context's \`migrations/\`.
5. **Run \`bun run typecheck\`, \`bun run test\` and \`bun run lint\`** after every change. All three must pass.
   \`bun run lint --fix\` fixes imports and style. Never turn a rule off: its message says what to write instead.

| To add | Run |
|---|---|
| A context | \`bunx newt add context <context>\` |
| newt's auth, where people sign in, beside the contexts | \`bunx newt add auth\` |
| A module: entity, use cases, routes, table, test | \`bunx newt add module <context>/<module>\` |
| A use case, its input and its test | \`bunx newt add use-case <context>/<module> <use-case>\` |
| A route that calls a use case | \`bunx newt add route <context>/<module> <use-case>\` (\`--method\`, \`--path\`) |
| An event | \`bunx newt add event <context>/<module> <event>\` |
| An error | \`bunx newt add error <context>/<module> <error> --kind <validation, unauthorized, forbidden, not-found, conflict>\` |
| A value object, its error and its test | \`bunx newt add value-object <context>/<module> <value-object>\` |
| A function its use cases share | \`bunx newt add service <context>/<module> <service>\` |
| Another module it uses | \`bunx newt add deps <context>/<module> <module>\` |
| A use case run on another module's event | \`bunx newt add worker <context>/<module> <use-case> --on <module>/<event>\` |
| A use case run on a cron | \`bunx newt add task <context>/<module> <use-case> --cron "0 3 * * *"\` |
| A module other contexts may use | \`bunx newt publish <context>/<module>\` |
| A page of a context's screens, at its path; the first makes the backend take pages | \`bunx newt add page <context>/<page> [--path /<path>/:<param>]\` |
| A region of a page, painted again on its own, at its GET | \`bunx newt add region <context>/<page>/…/<region>\` |
| An action of a page, its POST, which calls one use case | \`bunx newt add action <context>/<page>/…/<action> --calls <module>.<use-case>\` |
| A dialog, or a form that sends an action, of a page | \`bunx newt add dialog <context>/<page>/…/<dialog>\`, \`bunx newt add form <context>/<page>/…/<form> --action <action>\` |

Names are kebab-case on the command line (\`archive-in-workspace\`) and camelCase in code (\`archiveInWorkspace\`).
Before \`bun install\`, run \`bunx @newt-js/cli\`: npm's \`newt\` is another package.

## Layout

\`\`\`txt
src/index.ts                    startBackend: opens the contexts and serves them, with GET /health-check
src/auth.ts                     authenticate: who calls, for every context's router
src/contexts/contexts.ts        the contexts the backend opens
${parts.testDatabaseLine}src/contexts/<context>/
  <context>.context.ts          where it answers, opens its database and files, builds its modules in initialize
  migrations/                   its SQL, <number>_<name>_up.sql and _down.sql
  scopes/                       the scopes of its accounts, as workspace-scope.ts
  modules/<module>/
    <module>.module.ts          its use cases, the @UseCase() methods
    <module>.ts                 its one entity
    <module>.fields.ts          what its entity is: its fields and their rules
    <module>.contract.ts        what crosses it: its DTO, the input of each use case, its filter
    <module>.repository.ts      how its entity is read and saved
    <module>.routes.ts          its HTTP routes
    <module>.deps.ts            the modules it uses
    index.ts                    what other modules may import of it
    events/ errors/ attributes/ services/
    workers/                    what it runs on events of other modules: <module>.<use-case>.on.<module>.<event>.ts
    tasks/                      what it runs on a cron: <module>.<use-case>.ts
\`\`\`

## Designing

newt is domain-driven design in its own words: a context is a bounded context, a module is an aggregate whose root
is its entity, and its events leave through an outbox, saved in the same transaction as the entity. Decide where
a thing goes before writing it:

| When it is… | It is… |
|---|---|
| a value of one thing, checked with it (a title, a due date) | a field of its entity, or a value object if it has rules of its own |
| a thing with a life of its own: created, listed or changed on its own, or growing with use | a module of its own, that keeps the other's id ([modules.md](modules.md#where-an-entity-ends)) |
| a part of the app with its own data and words, that could live without the rest (billing) | a context of its own ([contexts.md](contexts.md#contexts)) |

| To… | Write… |
|---|---|
| read another module now | a call to its use case: \`this.deps.workspace.get(id)\` |
| change another module because something happened | an event it subscribes to, or a flow the save defers ([modules-together.md](modules-together.md#flows)) |
| keep a rule over several rows of one module (at most 100 open notes) | a \`persist\` hook with a guard ([data.md](data.md#saving)) |
| keep a rule that needs two modules saved at once | one module: newt never saves two in one transaction, so the others catch up by events |

## Rules to keep in mind

- One module, one entity. What grows with use or is listed on its own (a workspace's notes) is a module of its own
  that keeps the other's id, never an array inside it.
- Every public method of a module is a \`@UseCase()\`; it parses its input first, \`XCreateInput.parse(input)\`.
- A use case saves only its own module. To change another, that module reacts to an event, or the save defers a flow.
- A module never reacts to its own events. Another module is reached through \`this.deps\`, and imported only through
  its \`index.ts\` (\`'../workspace'\`), as types and errors.
- An entity method that calls \`this.change(…)\` also tracks its \`<Entity>_Updated\` event (\`newt add event <ctx>/<m> updated\`).
- A use case returns entities, never the ids it keeps of other modules: \`workspace\`, not \`workspaceId\`.
- Every route is private until it says \`{ public: true }\`. \`src/auth.ts\` signs no one in until it is written; with
  newt's auth, each context signs its people in through it instead ([contexts.md](contexts.md#auth)).
- A table changes only through a new migration; one that already ran is never edited.

## Guides

Read the one for what you are about to do. Each is short.

| Guide | Read it before |
|---|---|
| [modules.md](modules.md) | changing an entity, a use case, an error or a value object |
| [data.md](data.md) | adding a field, a migration, a filter, a read, or an id of another module |
| [modules-together.md](modules-together.md) | making modules work together: deps, events, workers, flows, tasks |
| [http.md](http.md) | adding routes, sign-in, guards, or data that belongs to one account (workspaces, teams) |
| [pages.md](pages.md) or [front.md](front.md) | a context's screens: pages (pages.md) or a built app (front.md), one or the other at its site's app path |
| [testing.md](testing.md) | writing or fixing a test |
| [contexts.md](contexts.md) | adding a context, newt's auth or signing in through it, using one context from another, files, email, \`.env\` |
| [lint.md](lint.md) | a lint error whose fix is not obvious |

The code of newt is in \`node_modules/@newt-js/core/src\`, with its types: read it when a guide is not enough.

## Commands

- \`bun run dev\`: the backend on \`PORT\`, restarted on every change.
- \`bun run test\`, \`bun run typecheck\`, \`bun run lint\`: tests, types and newt's lint. All three must pass.
- \`bun test src/contexts/<context>/modules/<module>\`: one module's tests.
- \`bunx newt --help\`, \`bunx newt <command> --help\`: what the command line can add.
  \`--json\` prints \`{ dryRun, files: [{ path, status, note? }], warnings, nextSteps }\`, or \`{ error }\` with exit code 1.
`
}
