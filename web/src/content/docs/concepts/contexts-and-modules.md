---
title: Contexts and modules
description: How newt splits a backend into parts with their own database, and each part into kinds of things.
sidebar:
  order: 1
---

A context is one part of your app with its own database, its own API and its own folder. A module is one kind of thing inside a context, such as a task or a project, with everything your app does with it.

newt splits a backend this way so each part stays small. You can read, test and change `chat` without opening `tasks`.

## Contexts

Newthub could have three contexts: `tasks`, `chat` and `docs`. Each one owns:

| What | Where, for the context `tasks` |
|---|---|
| Its folder | `src/contexts/tasks/` |
| Its database | `data/databases/tasks/tasks.sqlite`, or the path in `TASKS_DATABASE` |
| Its migrations | `src/contexts/tasks/migrations/` |
| Its API | under `/tasks/api/` |
| Its files | its own storage |
| Its jobs | a queue kept in its own database |

See [Database and migrations](/concepts/database/), [Files](/concepts/files/) and [Jobs and workers](/concepts/jobs-and-workers/) for each one.

One context never reads another's tables. Elsewhere this idea is called a *bounded context*, which is why newt's class is named `BoundedContext`.

:::tip
Start with one context. Add a second when a part of the app has its own data and could live without the rest, as chat does next to tasks.
:::

## Modules

A module is one kind of thing in a context: `task` and `project` in `tasks`. It keeps one [entity](/concepts/entities/) and offers its [use cases](/concepts/use-cases/).

```txt
src/contexts/tasks/modules/task/
  task.module.ts       the use cases
  task.ts              the entity
  task.fields.ts       what a task is: its fields
  task.contract.ts     what crosses it: the DTO, the inputs, the filter
  task.repository.ts   how a task is read and saved
  task.api.ts          its endpoints
  task.deps.ts         the other modules it uses
  index.ts             what other modules may import of it
  events/              its events, one file each
  workers/             what it does when an event of another module happens
  tasks/               what it does at fixed times
  errors/  attributes/  services/
```

The lint holds this shape: a module has only these files and folders (plus its tests, an optional `task-options.ts` and a `clients/` folder), and one entity. A second entity is a module of its own. See [Project structure](/start/project-structure/) for every file.

## How modules talk to each other

Inside a context, a module reaches another in two ways:

- It calls the other's use cases, which it gets as a dependency. See [Services and dependencies](/concepts/services-and-deps/).
- It reacts to the other's events. See [Events and subscriptions](/concepts/events/).

That is a module's API, and all another module reaches of it. Of another module it imports only what that module's `index.ts` offers, by its folder: `import type { ProjectDTO } from '../project'`. An `index.ts` offers, name by name, the types of its module, its contract (DTO, inputs, filter, sort) and its events, and its errors (to tell a known error apart). The lint rule `module-imports` refuses the rest: its fields, contract, entity, value objects, repository, endpoints, workers and services. `module-index` holds what an `index.ts` may offer.

## How contexts talk to each other

A context reaches another only through the modules that one publishes:

1. `newt publish tasks/project` makes the field that holds `project` in `Tasks_Context` public.
2. `newt add deps chat/message tasks` gives `message` the whole `tasks` context, which `src/contexts/contexts.ts` opens first.
3. A use case of `message` calls `this.deps.tasks.project.get(id)`.

The lint rule `context-imports` lets a context import only the contexts its `.context.ts` imports, and never in a cycle: if `chat` uses `tasks`, `tasks` cannot use `chat`. `published-modules` lets it reach only the modules the other publishes, and of those what their `index.ts` offers.

## How they are wired

This is what runs when the backend opens the `tasks` context:

```mermaid
flowchart TD
  A["src/contexts/contexts.ts"] --> B["Tasks_Context.open"]
  B --> C["ContextBase.open"]
  C --> E["ContextBase, with its HttpRouter"]
  E --> F["Tasks_Context.initialize"]
  F --> G["Project_Module.initialize"]
  F --> H["Task_Module.initialize"]
  G -->|"given as { project }"| H
  H --> I["its endpoints and workers"]
```

The backend opens every context listed in `src/contexts/contexts.ts`. `place` is `'configured'`, or `'memory'` for tests:

```ts title="src/contexts/contexts.ts"
export async function openContexts(
  platform: Platform,
  place: DataPlace,
): Promise<ContextToRun[]> {
  const tasks = await Tasks_Context.open(platform, place)
  return [tasks]
}
```

Each context opens its data in `open` with `ContextBase.open` (its database, its files and its router) and builds its modules in `initialize`. A module that uses another gets it there, so the one it uses is built first:

```ts title="src/contexts/tasks/tasks.context.ts"
const MIGRATIONS_FOLDER = join(import.meta.dir, 'migrations')

export class Tasks_Context extends BoundedContext {

  static initialize(
    base: ContextBase,
  ): Tasks_Context {
    const project = Project_Module.initialize(base)
    const task = Task_Module.initialize(base, {
      project,
    })
    return new Tasks_Context(base, { project, task })
  }

  private readonly project: Project_Module
  private readonly task: Task_Module

  private constructor(
    base: ContextBase,
    modules: {
      project: Project_Module,
      task: Task_Module,
    },
  ) {
    super('tasks', base, modules)
    base.router.mount(tasksApi(modules))
    this.project = modules.project
    this.task = modules.task
  }

  static async open(
    platform: Platform,
    place: DataPlace,
  ): Promise<Tasks_Context> {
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
    const context = Tasks_Context.initialize(base)
    return context
  }

}
```

`siteOf('tasks')` says where the context answers: its app at `/tasks` and its API at `/tasks/api`, unless `.env` moves them. `open` returns the context itself: `runContexts` reads its router, its site, its apps and its files from its base. Tests call `initialize` with a base of their own, from `testContext`.

Each module's `initialize` makes its repository and the module, which builds its endpoints and groups and keeps them in `api`; the context's `tasks.api.ts` joins every module's endpoints, and the context mounts them on its router. Its workers and tasks are fields of the module, which the context runs when it opens:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
export class Task_Module extends Module {

  static initialize(
    base: ContextBase,
    deps: Task_Deps,
  ): Task_Module {
    const repository = new Task_Repository(base)
    const module = new Task_Module(base, repository, deps)
    return module
  }

  readonly addFirstTaskOnProjectCreated = new Task_AddFirstTask_On_Project_Created()

  readonly events = {
    created: new DomainEventEmitter(this.bus, Task_Created),
  }

  readonly api

  private constructor(
    base: ContextBase,
    private readonly repository: Task_Repository,
    private readonly deps: Task_Deps,
  ) {
    super('task', base, deps)
    this.api = taskApi(this, deps)
  }

}
```

:::note
`initialize` is a convention of the generated code, not a method of `Module` or `BoundedContext`. You can change it freely.
:::

## The classes

You rarely touch these classes beyond what the CLI writes. This section lists what they offer.

### ContextBase

`ContextBase` holds what every module of a context shares. You make one per context.

| Option | Default | What it is |
|---|---|---|
| `name` | required | The context's name, without `:` |
| `platform` | required | What all contexts share |
| `database` | required | The context's database |
| `clock` | system clock | Where "now" comes from |
| `worker` | worker defaults | How its worker runs jobs |
| `writeRule` | `'error'` | `'off'`, `'warn'` or `'error'` |
| `guardRule` | `'error'` | `'off'`, `'warn'` or `'error'` |
| `conflictRetries` | see the list | Runs after a conflict |
| `storage` | none | Where its files go |
| `email` | none | What sends its emails |

- `platform` is shared by every context of the backend: its cluster, logger and observability. See [Logs and observability](/concepts/logs/).
- `clock`: tests pass a clock they can move.
- `worker`: see [Jobs and workers](/concepts/jobs-and-workers/).
- `writeRule`: see [the write rule](/concepts/use-cases/#the-write-rule). `guardRule`: see [guards](/concepts/repositories/#save-hooks-and-guards).
- `conflictRetries` defaults to `{ times: 3, duplicates: 1, backoffMs: 10 }`. See [retries](/concepts/use-cases/#retries-on-a-conflict).
- `storage` is `{ private?, public? }`; `email` is what sends its emails, and sending one without it throws. See [Files](/concepts/files/) and [Email](/concepts/email/).

What a `ContextBase` gives its modules:

| Field | What it is |
|---|---|
| `name`, `platform`, `clock`, `database` | What you gave it |
| `transactions` | The database's transactions; modules never use them |
| `useCaseRunner` | Runs every use case of the context |
| `bus` | Publishes the context's [events](/concepts/events/) |
| `worker` | Runs the jobs of the context's queue |
| `schedules` | Its [scheduled tasks](/concepts/schedules/) |
| `rateLimits` | Its rate limits |
| `storage` | `storage.private` and `storage.public` |
| `email` | Sends its emails |

Reading a `storage` that was not given throws.

### BoundedContext

`BoundedContext` is the context class you extend. Its constructor takes its `name`, its `base` and its modules, each its own and under its own name, or it throws. It has a `name` and its `base`, and:

| Method | What it does |
|---|---|
| `start()` | Starts the worker and the scheduled tasks |
| `stopWorker(deadlineMs?)` | Stops them, waiting up to `deadlineMs` for running jobs |
| `close()` | Closes the database |
| `stop()` | `stopWorker()`, then `close()` |

`runContexts` (in `src/index.ts`) calls these for you when the backend starts and stops.

### Module

`Module` is the class every module extends. Its constructor takes the module's name, the context's `base` and, optionally, its deps. It gives you:

- `name`: the module's name, `'task'`.
- `useCaseRunner`: the runner its use cases go through.
- `bus`: `protected`, the bus of its context. Its emitters go by it: `new DomainEventEmitter(this.bus, Task_Created)`.
- `addWorker(worker, deps)`: runs a worker's use case when its event happens. Its context calls it, for each worker the module holds in a field. See [Events and subscriptions](/concepts/events/).
- `addTask(task, schedules)`: runs a task's use case at its cron. Its context calls it, for each task the module holds in a field. See [Scheduled tasks](/concepts/schedules/).

## With the CLI

```sh
newt add context tasks
newt add module tasks/task
```

`newt add context` writes the context's folder, its `.context.ts`, its migrations folder, its lines in `.env` and `.env.example`, and opens it in `src/contexts/contexts.ts`. `newt add module` writes a module with its entity, its use cases, its endpoints, its table and its test, and adds it to `<context>.api.ts`. See [`newt add context`](/reference/cli/add-context/) and [`newt add module`](/reference/cli/add-module/).
