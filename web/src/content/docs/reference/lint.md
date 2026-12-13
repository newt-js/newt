---
title: Lint rules
description: Every rule of @newt-js/lint, with what it checks, a wrong and a right example, and why.
sidebar:
  order: 4
---

`@newt-js/lint` is an ESLint preset that keeps every module of your app built the same way. It exists so that whoever writes the code, a person or an AI agent, stays on the same rails: same files, same imports, writes only through the repository.

## Setup

`newt init` writes this file at the root of the backend:

```ts title="eslint.config.ts"
import { newt } from '@newt-js/lint'

export default newt({
  root: import.meta.dirname,
  contexts: { folder: 'src/contexts' },
})
```

Run it through the `lint` script, which calls ESLint with Bun so it loads the package's TypeScript as it is:

```sh
bun run lint   # bun --bun eslint
```

### Options of `newt()`

| Option | Meaning | Default |
|---|---|---|
| `root` | The folder of the config. Globs and folders are read from it. | ESLint's working folder |
| `files` | Globs of the files it lints. | `['**/*.ts']` |
| `contexts` | `{ folder, uses? }`: the folder of the contexts and, optionally, which contexts each one uses (`{ tasks: [], chat: ['tasks'] }`). Without `uses`, each context's `<name>.context.ts` says it by what it imports. | none: the context rules are off |
| `ui` | The folder of the UI the project's apps share (`src/ui`): every app may import it, and it is linted as `.ts` and `.tsx`. | none |

`uses` must list every context, each with the ones it uses (`[]` for none), and never in a cycle; otherwise `newt()` throws when ESLint loads the config.

Every rule is an `error`: a warning does not stop an agent. `**/dist/**` and `**/node_modules/**` are ignored.

:::caution
If you pass `uses`, list every context, even those that use none (`[]`). A missing context or a cycle makes the whole config fail to load.
:::

### What the package exports

| Export | What it is |
|---|---|
| `newt(options?)` | The preset: an array of ESLint configs. |
| `plugin` | The ESLint plugin with newt's rules, registered as `newt`. |
| `parser` | The TypeScript parser the preset reads with, for your own configs. |
| `tseslint` | The `typescript-eslint` the package carries. Take its configs from here: ESLint refuses two plugins under one name. |
| `STYLE` | The style rules from other plugins the preset turns on: `curly`, `brace-style`, `@stylistic/padded-blocks` and `@stylistic/max-len`. |

## Where each rule applies

| Files | Rules |
|---|---|
| Every linted file | `imports-and-exports`, `use-case-public-methods`, `use-case-params`, `use-case-reads`, `use-case-resolved`, `use-case-batched`, `worker-one-write`, `entity-updated`, `flow-steps`, `route-body-unchecked`, `route-public-rate-limit`, `framework-tables`, `repository-public-methods`, `no-disable`, and the rules from other plugins |
| A module's files (`**/modules/<module>/**`) | `module-entity`, `module-files`, `module-imports`, `module-index`, `module-names`, `entity-method-params`, `reaction-own-events`, `reaction-queue`, `route-parent`, `contract-imports`, `use-case-files`, `module-transactions` |
| Files in the contexts folder (with `contexts`) | `context-imports`, `published-modules`, `module-place`, `route-context`; `module-imports` for files outside the modules |
| A context's app (`<context>/app/**/*.{ts,tsx}`, with `contexts`) | `app-files`, `app-imports`, `app-styles`, `app-html`, `app-signal-reads`, `app-size`, `app-components`, `imports-and-exports`, `no-disable` |
| A context's pages (`<context>/pages/**/*.{ts,tsx}`, with `contexts`) | `page-files`, `page-composition`, `page-pieces`, `page-signals`, `page-attributes`, `ui-why`, and the rules of every linted file |

Without `contexts`, `route-context` still runs on module files.

## What may import what

This is what the import rules (`context-imports`, `published-modules`, `module-imports`, `contract-imports`) allow, with the `tasks` and `chat` contexts as the example:

```mermaid
flowchart TD
  chat["chat context"] -->|"only if chat.context.ts imports tasks: tasks.context.ts and the index.ts of the modules it publishes"| tasks["tasks context"]
  task["task module"] -->|"any file"| own["task's own files"]
  task -->|"only its index.ts, by its folder: '../project'"| project["project module"]
  contract["task.fields.ts, task.contract.ts"] -->|"only"| deps["zod, @newt-js/core, attributes/, its own fields, import type from another module's folder"]
```

Each rule is described in the sections that follow.

## Modules and contexts

### newt/module-files

A module has only its own files, named after it.

Allowed in `modules/task/`: `task.module.ts`, `task.ts`, `task.fields.ts`, `task.contract.ts`, `task.repository.ts`, `task.routes.ts`, `task.deps.ts`, `task-options.ts`, `index.ts` (what it offers the others), any `*.test.ts`, and the folders `events/`, `errors/`, `attributes/`, `services/`, `workers/` (what it runs on events of other modules: `task.<use-case>.on.<module>.<event>.ts`, or `task.<use-case>.on.<context>.<module>.<event>.ts` for an event of another context), `tasks/` (what it runs at its times: `task.<use-case>.ts`) and `clients/` (what it talks to outside through: `<client>/<client>-client.ts`, and its adapters in `adapters/<adapter>/`). An event's file starts with the module's name. The class a worker's or a task's file exports is named after it.

```txt
modules/task/helpers.ts                                  wrong: not a file a module has
modules/task/utils/dates.ts                              wrong: not a folder a module has
modules/task/events/completed.ts                         wrong: name it task-completed.ts
modules/task/task.workers.ts                             wrong: one file per worker, in workers/
modules/task/workers/add-first-task.ts                   wrong: name it task.add-first-task.on.project.created.ts
modules/task/workers/task.add-first-task.on.project.created.ts   right: holds Task_AddFirstTask_On_Project_Created
modules/task/tasks/task.remind-overdue.ts                right: holds Task_RemindOverdue_Task
modules/task/services/due-dates.ts                       right
```

Why: whoever opens a module knows where everything is.

### newt/module-entity

A module keeps one entity: only its `<module>.ts` declares a class that extends `Entity`, and only one, even through base classes of your own.

```ts
// modules/task/task.ts
export class Task extends Entity<typeof TaskFields> {

  /* ... */

}
export class Comment extends Entity<typeof CommentFields> {

  /* ... */

} // wrong: a second entity
```

Right: make `comment` a module of its own (`newt add module tasks/comment`) and keep its id in the task.

Why: each module guards one thing; another entity is another module, referenced by its id.

### newt/module-imports

A module reaches another module of its context only through its API:

- its use cases, through the dependency [`newt add deps`](/reference/cli/add-deps/) wires (`this.deps.project.get(...)`), and its events through that same dependency (a worker's `event(deps)` returns `deps.project.events.created`);
- what its `index.ts` offers, imported from the module's folder (`'../project'`): the type of its module, the types of its contract and events, and its errors as they are, to tell a known error apart with `instanceof` (`newt/module-index` says what it may hold).

Everything else is the module's own: its fields, contract, entity, value objects, repository, routes, workers and services.

```ts
// modules/task/task.module.ts
import { Project_Repository } from '../project/project.repository' // wrong
import type { ProjectDTO }    from '../project/project.contract'   // wrong: through its index.ts
import type { ProjectDTO }    from '../project'                    // right
import type { Project_Module } from '../project'                   // right
import { ProjectNotFound }    from '../project'                    // right
```

An id a module keeps of another module's entity, such as a task's `projectId`, is a value object of its own: `attributes/project-id.ts`, with `class ProjectId extends Uuid`. It is not `project`'s class, so the module hands `project` its value: `projectId.value`.

The modules of a context never use each other in a cycle: in a `<module>.deps.ts`, an import of a module that already uses this one, directly or through others, is reported.

A file of no module (such as the context's `<context>.context.ts`) may import what it composes, but re-exports of a module only what its `index.ts` offers, by its folder.

Why: through another module's entity, repository, fields or contract, a module would read, write, build or parse its data behind its use cases, and a change inside that module would break it.

### newt/module-index

A module's `index.ts` is what it offers the others, and it only re-exports, name by name: the types of its `<module>.module.ts`, of its `<module>.contract.ts` (its DTO, inputs, outputs, filter and sort) and of its `events/` (`export type { … }`), and its `errors/` (`export { … }`), the only values. Never `export *`, never code of its own, and never its fields: a name that ends in `Fields` is what its entity is inside, and is refused.

```ts
// modules/note/index.ts
export * from './note.contract'                              // wrong: name each thing
export type { NoteFields }    from './note.fields'           // wrong: the entity's fields
export { NoteNotFound }       from './errors/note-not-found' // right
export type { Note_Module }   from './note.module'           // right
export type { NoteDTO }       from './note.contract'         // right
```

Why: a name goes out only when it is written here, and no server code goes with the types.

### newt/module-names

A module is named after its folder, in camelCase: the name it gives `super`, and the start of the names of its events, schedules and rate limits (`static readonly eventName`, `schedules.define`, `rateLimits.define`). Test files are skipped.

```ts
// modules/workspace-member/workspace-member.module.ts
super('members', base, deps)                        // wrong
super('workspaceMember', base, deps)                // right
base.rateLimits.define('invites', { limit: 20, windowMs: 60_000 })          // wrong
base.rateLimits.define('workspaceMember.invites', { limit: 20, windowMs: 60_000 }) // right
```

Why: its use cases and its workers' queues are named after it; written by hand, a name could say another module.

### newt/module-place

A module lives in its context: `<context>/modules/<module>/`, with its `<module>.module.ts`. A file under `<context>/features/`, under `<context>/module/`, or in a folder of `modules/` with no `<folder>.module.ts` is reported.

```txt
src/contexts/tasks/features/billing/invoice/invoice.ts   wrong: a context has no features
src/contexts/tasks/module/task/task.ts                   wrong: it is modules/
src/contexts/tasks/modules/shared/dates.ts               wrong: shared has no shared.module.ts
src/contexts/tasks/modules/task/task.ts                  right
```

Why: no rule of a module's would check a file elsewhere, and newt would not take it as one.

### newt/context-imports

A context imports only the contexts it says it uses, never in a cycle.

What a context uses is the `uses` option or, without it, the contexts its `<name>.context.ts` imports, where it is opened with them. A file directly in the contexts folder belongs to no context: no context imports it, and it imports no context, but for `contexts.ts`, the list of the contexts the backend opens, which imports each one's `<name>.context.ts`.

```ts
// src/contexts/chat/modules/message/message.module.ts
import type { Task_Module } from '../../../tasks/modules/task/task.module'
// wrong, unless chat.context.ts imports tasks
// (or uses says chat: ['tasks'])
```

Why: contexts depend on each other in one direction only, so each can be read, tested and moved on its own.

### newt/published-modules

Another context is reached only through what it offers: its class, in `<name>.context.ts`, and, of the modules it publishes (the public fields of that class, `public readonly task: Task_Module`), what their `index.ts` offers, by the module's folder. [`newt publish`](/reference/cli/publish/) publishes one. Which contexts may be reached at all is `newt/context-imports`'s to say.

```ts
// src/contexts/chat/modules/message/message.module.ts
import type { TaskDTO } from '../../../tasks/modules/task/task.contract' // wrong: tasks's own
import type { TaskDTO } from '../../../tasks/modules/task'               // right, if tasks publishes task
import type { Tasks_Context } from '../../../tasks/tasks.context'        // right
```

Why: a context decides what the others may use of it, and keeps the rest free to change.

### newt/contract-imports

A module's `<module>.fields.ts` and `<module>.contract.ts` import only `zod`, `@newt-js/core` (its root, not an adapter's entry), the module's own value objects (`attributes/`), the contract also its own fields, and other modules' DTO types (`import type` from the module's folder, its `index.ts`).

```ts
// modules/task/task.contract.ts
import { Task }            from './task'                      // wrong
import { ProjectDTO }      from '../project'                  // wrong: types only
import type { ProjectDTO } from '../project'                  // right
import { Priority }        from './attributes/priority'    // right
import { ProjectId }       from './attributes/project-id'  // right: task's own
import { TaskFields }      from './task.fields'            // right: its own fields
```

What of another module may be imported at all is `newt/module-imports`'s to say, so a file of it other than its `index.ts` is reported there.

Why: the fields say what the entity is, and the contract what crosses the module; neither says how the module works.

## Use cases

### newt/use-case-public-methods

In a `*.module.ts`, every public method of a class that extends `Module` is marked `@UseCase()`. A public function in a field, or in a public constructor parameter, is refused too.

```ts
async archive(input: TaskArchiveInput) { /* ... */ } // wrong
@UseCase()
async archive(input: TaskArchiveInput) { /* ... */ } // right
private toRow(task: Task) { /* ... */ }            // right: private
```

Why: `@UseCase` is what runs a method as a use case (write rule, retry on conflict, trace).

### newt/use-case-params

A use case's parameters are attributes (a value object, or a single attribute such as an id as a plain `string` or `number`) or types of the module's contract, and each parameter typed with an input is parsed with that schema.

Refused: a parameter with no type, `unknown` or `any`, an object type written in place, and a parameter typed with an input (`z.input<typeof XInput>`) that nothing parses with `XInput.parse` (in the use case or in a private method it hands it to).

```ts
@UseCase()
async completeTask(input: { id: string }) { /* ... */ } // wrong: object written in place

@UseCase()
async completeTask(input: TaskCompleteTaskInput): Promise<TaskDTO> {
  const { id } = TaskCompleteTaskInput.parse(input) // right
  // ...
}
```

Why: a type checks nothing at run time; the schema does.

### newt/use-case-reads

In a `*.module.ts`, `find`, `paginate` and `count` read by criteria and `get` by id, never by text; `count` takes exactly `(criteria)`, and `search` exactly `(text, page)`.

```ts
async find(text: SearchText) { /* ... */ }                      // wrong
async search(text: SearchText, page: PageRequest) { /* ... */ } // right
```

Why: every module reads the same five ways: `find(criteria, sort?)`, `get(id)`, `paginate(criteria, page, sort?)`, `count(criteria)`, `search(text, page)`.

### newt/use-case-resolved

What a use case returns holds no id it keeps of another entity: in place of `projectId` (an id that is a value object, its value branded with its class), the entity it names, `project`. It looks through lists, pages and the entities resolved in them. An id of its own entity's kind (a task's `parentId`) and a plain `string` (an id of another system) are no reference. It needs the program typescript-eslint builds.

```ts
@UseCase()
async get(id: string): Promise<OrderRow> { /* ... */ } // wrong: returns customerId and lines[].productId

@UseCase()
async get(id: string): Promise<OrderDTO> {
  // ...
  return order.toDTO() // right: customer and lines[].product
}
```

Why: a module shows its entities, never what it keeps of them. See [References to other modules](/concepts/use-cases/#references-to-other-modules).

### newt/use-case-batched

In a `*.module.ts`, a call to another module's use case (`this.deps.<module>.<use case>(…)`) is never inside a loop (`for`, `for…of`, `while`…) or a callback a list runs once per item (`map`, `flatMap`, `forEach`, `filter`, `reduce`, `some`, `every`, `find`…). The list a `for…of` reads runs once, and is allowed.

```ts
const lines = await Promise.all(input.lines.map(async line => ({
  product: await this.deps.catalog.product.get(line.productId), // wrong: one call per line
  quantity: line.quantity,
})))

const products = await this.deps.catalog.product.find({ field: 'id', op: 'in', value: input.lines.map(line => line.productId) })
const lines = input.lines.map(line => ({ product: referenced(products, line.productId, 'product'), quantity: line.quantity })) // right: one call
```

Why: each call to another module is a query, or a request when it lives elsewhere. One per item makes a list as slow as it is long (N+1). See [References to other modules](/concepts/use-cases/#references-to-other-modules).

### newt/use-case-files

What a module does with its files is done by use cases named after it: `uploadUrl` is called by `uploadStart`, `verifyUpload` by `uploadConfirm`, `signedUrl` by `downloadUrl`, each a method of the module itself. Each of those use cases makes its call. A prefix tells apart several kinds of file (`avatarUploadStart`).

```ts
@UseCase()
async attach(input: DocumentAttachInput) {
  await this.files.uploadUrl(/* ... */) // wrong: call it from uploadStart
}
```

Why: every module reads the same, and an upload is never confirmed without being verified.

### newt/worker-one-write

A use case a worker or a task runs (read from the names of the module's files in `workers/` and `tasks/`: `link.send-email.on.user.created.ts` runs `sendEmail`) writes once, and last: in its `*.module.ts`, nothing follows the statement that writes (a `persist`, or a method of the class that calls one) but a `return` of what is there, and no write is inside a loop.

```ts
// modules/link/workers/link.send-email.on.user.created.ts runs sendEmail

@UseCase()
async sendEmail(id: string): Promise<void> {
  const link = Link.create(id)
  await this.repository.persist(link)
  await sendEmail(link) // wrong: never retried if it fails
}

@UseCase()
async sendEmail(id: string): Promise<void> {
  const link = Link.create(id)
  await sendEmail(link)
  await this.repository.persist(link) // right: the write goes last
}
```

Save a list with one `persist([…])`. A second write is a second worker.

Why: the first write takes the worker's event as received, so what fails after it is never retried.

## Entity, repository, routes and reactions

### newt/entity-method-params

In a module's `<module>.ts`, no non-private method of the entity takes a type of the contract (a name that ends in `DTO` or `Input`) or a `…Props` type. It takes the object it needs, written in place; a field of it may be a DTO. With two fields or more, each goes on a line of its own (`--fix` puts them so). The constructor and `fromDTO` are exceptions.

```ts
static create(input: TaskCreateInput): Task { /* ... */ }        // wrong
static create(props: TaskCreateProps): Task { /* ... */ }      // wrong

static create(props: { name: string }): Task { /* ... */ }  // right
```

Why: the entity speaks its own words, so a change in the API contract does not change it.

### newt/entity-updated

A method of an entity that calls `this.change(…)` also tracks its `<Entity>_Updated` event, `this.trackEvent(new <Entity>_Updated(…))`, besides any event that names what changed.

```ts
rename(props: { name: string }): void {
  this.change({ name: props.name }) // wrong: tracks no Note_Updated
}

rename(props: { name: string }): void {
  this.change({ name: props.name })
  this.trackEvent(new Note_Updated(this.data)) // right
}
```

`newt add event <context>/<module> updated` writes the event.

Why: whoever wants to know of every change of an entity listens to one event.

### newt/repository-public-methods

A class that extends `Repository` (or `BaseRepository`) declares no public method and overrides none: `persist`, `find`, `count`, `paginate` and `purge` are all it has. It only says how rows are read and written, in the protected `toEntity`, `toRow` and `toChanges`.

```ts
export class Task_Repository extends Repository<Task> {

  async findOverdue() { /* ... */ }                           // wrong
  protected toEntity(row: ResolvedRow<Task>): Task { // right
    return Task.fromDTO(row)
  }

}
```

Why: decisions live in use cases and entities, not in the repository.

### newt/route-context

No route a context registers, on its router or a group of it, starts with the context's name: the router already puts `/<context>/api` before every route. A path that starts with its own module's plural is let be: in the context `tasks`, the module `task` answers at `/tasks/api/tasks`.

```ts
// src/contexts/tasks/modules/task/task.routes.ts
router.get('/tasks/tasks/:id', handle) // wrong: answers at /tasks/api/tasks/tasks/:id
router.get('/tasks/:id', handle)       // right: answers at /tasks/api/tasks/:id
router.group('/reports', { middleware }).get('/overdue', handle) // right
```

Paths are read through consts, templates and a group's prefix. A path the rule cannot read is let be. Test files are skipped.

Why: the context's prefix already keeps two contexts apart, so its name in the route would only repeat it.

### newt/route-parent

In a `*.routes.ts`, no route or group writes the path of one thing of another module: it hangs from the group that module exposes.

```ts
// src/contexts/notes/modules/note/note.routes.ts
router.get('/folders/:folderId/notes', handle)  // wrong: writes folder's path
deps.folder.routes.one.get('/notes', handle)    // right
```

A module's path is its name in plural. One with an irregular plural is let be.

Why: a module's path is written once, in it. If it moves, or its group comes to check something, what hangs from it follows. See [Nested resources](/concepts/services-and-deps/#nested-resources).

### newt/route-body-unchecked

In a `*.routes.ts`, the request body is never given a type before something parses it: no `await request.json() as X`, `<X>`, or `const body: X = await request.json()`.

```ts
router.post('/tasks', async request =>
  Response.json(
    await tasks.create((await request.json()) as TaskCreateInput),
  ),
) // wrong

router.post('/tasks', async request =>
  Response.json(await tasks.create(await bodyOf(request)), {
    status: 201,
  }),
) // right
```

Why: the use case parses the body with its schema; a cast would hide a missing parse.

### newt/route-public-rate-limit

In a `*.routes.ts`, a public route that writes (`post`, `put`, `patch`, `delete`) takes a `rateLimit` among its options. A `get` only reads. Options the rule cannot see (a variable from another file, a spread) are let be.

```ts
router.post('/shared-notes', handler, { public: true }) // wrong

const tries = rateLimits.define('note.shares', { limit: 20, windowMs: 60_000 })
router.post('/shared-notes', handler, { public: true, rateLimit: { limit: tries, by: 'ip' } }) // right
```

Why: anyone can call it without a session, and each call writes: with no limit, a script fills the database or tries passwords at will.

### newt/reaction-queue

A subscription's queue is `<module>.<useCase>_on_<module>.<event>`. In a module's files, it starts with that module, its callback calls that use case on the module, and it ends with the event it subscribes to. `Module.on` must be called on the module whose files it is in.

```ts
// modules/notification/notification.module.ts
deps.task.events.completed.subscribe(
  c => notifications.notifyAssignee({ taskId: c.id }),
  { strategy: 'handler', queue: 'project.notify_on_task.completed' },
) // wrong

readonly notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed() // right
```

Why: the queue's name says who reacts to what, and must not lie. A worker's queue is named for you, after its class.

### newt/reaction-own-events

A module never reacts to its own events: with a worker on one of them, with `on`, or with a handler's `subscribe` that calls one of its use cases. Its tasks are not its events: `tasks/task.purge.ts` is fine.

```txt
modules/task/workers/task.count-done.on.task.completed.ts      wrong
```

```ts
// modules/task/task.module.ts
await this.repository.persist(task, {
  defer: [this.flow(this.countDone, { projectId }, { key: `project:${projectId}` })],
}) // right
```

Why: a module's events are for the other modules. What its own save should also do is said in that save, as a [flow](/concepts/flows/) whose steps are use cases: kept with the save, run in order, each step once.

### newt/flow-steps

In a `@Flow()` method of a `*.module.ts`, `this.deps`, `this.repository` and `this.base` are used only inside a step; each step is named with a string, once; and no step is inside another.

```ts
@Flow()
private async countDone(step: Step, { projectId }: { projectId: string }): Promise<void> {
  const done = await this.repository.count({ projectId, state: 'done' })      // wrong: between steps
  await step('project', () => this.deps.project.setDone({ id: projectId, done }))
}

@Flow()
private async countDone(step: Step, { projectId }: { projectId: string }): Promise<void> {
  const done = await step('count', () => this.repository.count({ projectId, state: 'done' }))
  await step('project', () => this.deps.project.setDone({ id: projectId, done })) // right
}
```

Why: a flow that resumes runs its method again from the start, and only a step gives back what it gave. A read between steps could see something else the second time; a step is kept by its name, so two of one name would mix up their results.

### newt/module-transactions

A module never opens a transaction from its base's `transactions`: it writes through its repository's `persist`. A field of your own called `transactions` (such as a repository) is not affected; the rule tells them apart by type.

```ts
await base.transactions.run(async () => { /* ... */ })       // wrong
await this.tasks.persist(task)                               // right
```

Why: `persist` runs the transaction, checks the write rule and publishes the events.

### newt/framework-tables

No code names a table starting with `newt_`, neither in `records('…')`, nor as a repository's table, nor in SQL (after `FROM`, `INTO`, `UPDATE`, `JOIN`, `TABLE` or `ON`).

```ts
base.database.records('newt_job')            // wrong
super(base, 'newt_job', { scope: 'none' })  // wrong
db.query('SELECT * FROM newt_job')           // wrong
super(base, 'task', { scope: 'none' })      // right
```

Why: `newt_…` tables are newt's (jobs, schedule ticks, idempotency keys, applied migrations) and may change in any release.

## A context's app

With `contexts`, these rules check every app under `<context>/app/` (`.ts` and `.tsx`), built on `@newt-js/client` and `@newt-js/react` with the components the project chose: see [Serving an app](/guides/app/#build-it-with-newts-packages). Outside an app's own `components/ui/`, an app composes and never styles.

### newt/app-files

Each thing in its place. At the root: `main.tsx`, `app.tsx`, `app.routes.tsx`, `base.ts` and the folders `components/`, `services/`, `guards/`, `pages/` and `features/`. `components/` holds `ui/` (what looks its own way), `blocks/` (pieces reused on several screens) and `layouts/` (the structures of screens). In `features/`, `pages/`, `services/` and each of those, a folder per piece; every file and folder in it is named after the folder it is in, and every component has a folder of its own. `components/ui/` imports none of the others; `blocks/` and `layouts/` import only `ui/`. `pages/` holds no `*.service.ts`, `*.state.ts` nor `*.api.ts`. Only an api file (`*.api.ts`) and `main.tsx` import `Requester`. A feature imports no other feature, and is reached from outside only with `lazy(() => import(…))`.

```txt
features/clients/clients-list.tsx               wrong: a component loose beside its feature
features/clients/clients-list/clients-list.tsx  right
```

Why: nobody has to guess where something is, and a feature is downloaded only when it is opened.

### newt/app-imports

An app imports its own files, the project's shared UI (`ui`), and only types from its context's modules (their `index.ts`) and from newt. Never server code: `bun`, `bun:*` and Node's modules only as types.

```tsx
import { TaskNotFound } from '../../modules/task'   // wrong
import type { TaskDTO } from '../../modules/task'   // right
```

Why: server code must never reach the browser.

### newt/app-styles

Outside `components/ui/`: no `className`, `class` nor `style`, not even inside an `attributes` object handed to a component; no `<style>`; no `cn`, `class-variance-authority`, `tailwind-merge` nor `clsx`; and no stylesheet but the theme `main.tsx` imports.

```tsx
<View className="toolbar" gap={2} />   // wrong
<View direction="row" gap={2} />       // right: the component's own props
```

Why: every screen looks the same when no screen styles.

### newt/app-html

Outside `components/ui/`, no element of the browser's own (`div`, `h1`, `p`…): a box, a heading and a text are the project's components.

Why: the components carry the look, the spacing and the accessibility; a bare `div` carries none.

### newt/app-signal-reads

A component reads a signal with `useValue`, never its `.value` while it renders. In a handler or an effect `.value` is fine. With types, only a signal's `.value` counts.

```tsx
const items = clients.list.items.value            // wrong: never repaints
const items = useValue(clients.list.items)        // right
```

Why: `.value` read in render gives the value once, and the component never paints again when it changes.

### newt/app-size

A piece that grows is split: a component file in at most 100 lines, its JSX nested 4 deep, a component with 1 `useService` and 3 `useValue`; a service in at most 150 lines, 7 public methods and 3 `inject()`. Blank lines are not counted.

Why: a piece that does one thing is read, tested and changed on its own.

### newt/app-components

A component with a look of its own, in `components/ui/`, says in its doc comment, on a line `Why: …`, why nothing of the project's components composes it.

```tsx
/**
 * The map of the open sessions.
 * Why: none of the project's components is a map.
 */
export function SessionsMap() { … }
```

Why: a component that looks its own way is the last resort, made with a person's approval, and the reason is kept where the next person reads it. `blocks/` and `layouts/` only compose, and need none.

## A context's pages

With `contexts`, these rules check the pages a context paints on the server, under `<context>/pages/` (`.ts` and `.tsx`), made with `newt add page`, `newt add region`, `newt add action`, `newt add dialog` and `newt add form`. A context's site's app path has its pages or an app, never both.

| Rule | What it wants |
|---|---|
| `newt/page-files` | Each file by its name: `<context>.pages.ts` (its `register<Context>Pages`); a page a folder, its `<page>.page.tsx` (its `…Page`) and `<page>.page.routes.ts` (its `register<Page>Page`); each piece a folder named as it, its pieces inside: `<name>.region.tsx` (one `…Region`, named as its file), `<name>.dialog.tsx` (its `…Dialog`), `<name>.form.tsx` (its `…Form`) and `<name>.tsx`; `<name>.action.ts` (one `…Action`, named as its file) beside what sends it; in `components/`, `ui/<name>/<name>.tsx`, `blocks/<name>.tsx` and `layouts/<name>.tsx`. Each imports what is below it, what a folder above it holds and `components/`, never what is inside another branch. Each `.tsx` starts with `/** @jsxImportSource @newt-js/html */`, so its JSX is HTML whatever the backend's other `.tsx` are (`--fix` writes it). |
| `newt/page-composition` | A page is composed of the kit's components and the context's own: no HTML nor style of its own. |
| `newt/page-pieces` | A component reads no data, an action calls one use case, a page and a region change nothing. |
| `newt/page-signals` | Signals are named from their schema, with `set()`, `signal()` and `field()`, never by hand. |
| `newt/page-attributes` | HTML and Datastar, not React: HTML's attributes, `on()` for events, kebab-case keys. |
| `newt/ui-why` | A component of `components/ui/<name>/` says on a `Why: …` line why the kit is not enough, and its `.css` reads only the kit's `--ui-*` variables. |

## Style

### newt/imports-and-exports

Imports go first, then exports from other files, all together at the head of the file. Packages go before the aliases of the tsconfig's `paths`, and those before local files, each group split from the next by a line of dashes; local files go from the farthest (`../../x`) to the nearest (`./x`). Each line imports one name, in braces, and the lines are sorted and aligned at `from`. A default import is written `{ default as name }`, and a type is imported with `import type`. `import * as` is refused: name what it takes.

```ts
// wrong
import { Task, type TaskDTO } from './task'
import { z } from 'zod'

// right
import { z }            from 'zod'
// --------------------------------------------------------
import { Task }         from './task'
import type { TaskDTO } from './task'
```

It fixes itself, except where a comment sits among the imports, other code sits between them, or a line imports `* as`. The CLI writes its files this way.

Why: with one name per line, adding or removing an import changes one line, and every file reads the same.

## The lint's own discipline

### newt/no-disable

No comment turns off, for a stretch of code, a `newt/…` rule or one the preset turns on, nor changes it. One line may be let off with `eslint-disable-next-line` or `eslint-disable-line` when the comment names the rule and gives a reason after `--`.

```ts
/* eslint-disable newt/module-imports */ // wrong
/* eslint newt/module-imports: "off" */ // wrong
// eslint-disable-next-line curly // wrong: no reason
// eslint-disable-next-line       // wrong: names no rule
// eslint-disable-next-line curly -- generated by a tool, no braces
if (a) b() // right
```

A bare `/* eslint-disable */` is reported too: the preset's processor keeps it from silencing this rule.

Why: an agent that cannot make the code pass would otherwise make the lint pass.

## From other plugins

| Rule | Enforces |
|---|---|
| `@typescript-eslint/no-floating-promises` | Every promise is awaited or handled. |
| `@typescript-eslint/no-misused-promises` | No async function where nobody awaits it (a `setInterval`, an event, a `forEach`). |
| `curly` (`all`) | Every `if`, `else` and loop has braces. Fixes itself. |
| `brace-style` (`1tbs`, no single line) | Every body goes on lines of its own. Fixes itself. |
| `@stylistic/padded-blocks` (classes) | A class has a blank line inside it, after its `{` and before its `}`. Fixes itself. |
| `@stylistic/max-len` (160) | No line is longer than 160 characters, strings too, except a line with a URL or a regular expression, or an import (aligned at `from` by `newt/imports-and-exports`). Does not fix itself: break the line. |

:::tip
`bun run lint --fix` fixes the `curly`, `brace-style`, `padded-blocks` and `imports-and-exports` errors for you.
:::

The preset also sets `reportUnusedDisableDirectives: 'error'`: a disable comment that turns off nothing is an error.
