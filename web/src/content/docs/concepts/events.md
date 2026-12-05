---
title: Events and subscriptions
description: An event says that something happened; a subscription runs a use case when it does.
sidebar:
  order: 9
---

An event is a small record that says something happened in your app, such as "task completed". It lets other parts of the app react to it later, without the code that completed the task knowing about them.

## An event

You define an event with `defineEvent`: a name and a zod schema for what it carries (its *payload*).

```ts title="src/contexts/tasks/modules/task/events/task-completed.ts"
import { defineEvent } from '@newt-js/core'
// --------------------------------------------------------
import { TaskSchema }  from '../task.schema'

export const Task_Completed = defineEvent('task.completed', TaskSchema)
```

`defineEvent` returns a class. `new Task_Completed(payload)` checks the payload against the schema and throws `InvalidEvent` if it does not pass.

Every event carries:

| Field | What it is |
|---|---|
| `name` | the name you gave it, `task.completed` |
| `payload` | what the schema parsed |
| `occurredAt` | when it was made, an ISO date |

### Names

An event is named `<module>.<what happened>`, in camelCase: `task.completed`, `project.created`. The name is part of the queue of every subscription to it. If you rename an event, jobs already waiting under the old name have no worker left, and newt logs a warning about them.

### What a payload can hold

The payload is saved as JSON and read again later, so its schema must give back exactly what it takes:

- Only JSON values: strings, numbers, booleans, `null`, arrays and plain objects.
- No `.transform()` and no `.default()`.
- Brands only on strings and numbers, which is what [value objects](/concepts/value-objects/) use.

:::tip
`newt add event` gives the event the entity's schema, so the payload is the entity as it was changed. A smaller payload is a `.pick()` of it, as `TaskSchema.pick({ id: true })`: the use case that reacts reads the rest from the database.
:::

## Emitting an event

An event goes out only when an entity records it, with `trackEvent`, in the method that makes the change. Say `TaskSchema` has a `doneAt` field (see [Entities](/concepts/entities/#changing-it)):

```ts title="src/contexts/tasks/modules/task/task.ts"
complete(): void {
  if (this.data.doneAt) {
    throw new AlreadyDone()
  }
  this.change({ doneAt: now().toISOString() })
  this.trackEvent(new Task_Completed(this.data))
}
```

A use case calls that method and saves the task:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
@UseCase()
async completeTask(input: TaskCompleteTaskDTO): Promise<TaskDTO> {
  const { id } = TaskCompleteTaskSchema.parse(input)
  const [task] = await this.repository.find({ id }, { limit: 1 })
  if (!task) {
    throw new TaskNotFound()
  }
  task.complete()
  await this.repository.persist(task)
  return task.toDTO()
}
```

:::caution[The CLI does not emit for you]
`newt add event` writes the event class, and `newt add use-case` writes a use case that reads and saves without changing anything. Until an entity method calls `trackEvent` and a use case calls that method, the event never happens and no subscription to it runs.
:::

The event goes out when the repository saves the entity:

- It is saved in the same transaction as the change. If the save fails, the event is gone too; if it succeeds, the event is kept.
- Tracking a second event with the same name, before the save, replaces the first.
- An event needs a change. Saving an entity that tracked an event but changed nothing throws `EventWithoutChange`.

Newt also records who emitted it: the `userId` of the current [actor](/concepts/actor-and-scope/), or `null`.

## Making events public: eventsOf

A module lists the events others may react to in its `events` field, with `eventsOf`:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
readonly events
readonly routes

private constructor(
  base: ContextBase,
  private readonly repository: Task_Repository,
  router: HttpRouter,
  private readonly deps: Task_Deps,
) {
  super('task', base.useCaseRunner, deps)
  this.events = eventsOf(base.bus, {
    created: Task_Created,
    completed: Task_Completed,
  })
  this.routes = registerTaskRoutes(router, this, deps)
}
```

Each key becomes something you can subscribe to: `tasks.events.completed`.

## Subscriptions

A subscription runs a use case of a module each time an event of another module happens. You write it with `module.on(event, 'useCase', map)` in the reacting module's `*.workers.ts`. Here `notification`, which uses `task`, tells the assignee when a task is completed:

```ts title="src/contexts/tasks/modules/notification/notification.workers.ts"
import type { Notification_Deps }   from './notification.deps'
import type { Notification_Module } from './notification.module'

export function registerNotificationWorkers(
  notifications: Notification_Module,
  deps: Notification_Deps,
): void {
  notifications.on(
    deps.task.events.completed,
    'notifyAssignee',
    completed => [{ id: completed.id }],
  )
}
```

- The first argument is the event, from the `events` of a module it is given.
- The second is the name of a use case of this module. TypeScript checks it.
- The third turns the payload into the use case's arguments, as an array. Leave it out when the use case takes none.

The module's `initialize` calls `registerNotificationWorkers(module, deps)` once, when the context opens.

:::note[Never its own events]
A module does not subscribe to its own events: they are for the others. What its own save should also do, it defers in that save as a [flow](/concepts/flows/). The lint rule `reaction-own-events` refuses `tasks.on(tasks.events.completed, …)`.
:::

### The map's second argument

The map also gets `meta`, with what newt knows about the event:

| Field | What it is |
|---|---|
| `id` | the event's id |
| `name` | its name |
| `occurredAt` | when it happened |
| `actor` | the `userId` that emitted it, or `null` |
| `signal` | an `AbortSignal`, aborted when the worker stops |

```ts
notifications.on(
  deps.task.events.completed,
  'notifyAssignee',
  (completed, meta) => [{ id: completed.id, completedBy: meta.actor }],
)
```

:::caution
The use case runs later, with no signed-in actor and in no [scope](/concepts/actor-and-scope/#scope). Calling `currentActor()` inside it throws: pass `meta.actor` as an argument instead. To act inside an account, enter its scope from the payload, as `workspaceScope.run(workspaceId, …)`.
:::

### Options

A fourth argument takes options:

| Option | What it does | Default |
|---|---|---|
| `when` | a function of the payload; the use case runs only when it returns `true` | always |
| `attempts` | how many times it is tried before the job is marked dead | `5` |
| `queue` | the queue's name | `<module>.<useCase>_on_<event>` |

```ts
notifications.on(
  deps.task.events.completed,
  'notifyAssignee',
  completed => [{ id: completed.id }],
  { attempts: 3 },
)
```

`when` is checked when the event is emitted: if it returns `false`, no job is queued at all.

The queue name is how newt finds the jobs of a subscription. A custom `queue` must still read `<module>.<use case>_on_<event name>` (lint `reaction-queue`). Two subscriptions cannot share a queue.

## What happens when an event is emitted

This is what happens, in order, when `completeTask` saves a task that tracked `task.completed`:

```mermaid
sequenceDiagram
  participant U as completeTask
  participant R as Repository
  participant D as Database
  participant W as Worker
  participant S as notification.notifyAssignee
  U->>R: persist(task)
  R->>D: update the task row
  R->>D: one job per subscription
  D-->>W: commit wakes the worker
  W->>D: take the job
  W->>S: run the use case
  alt it succeeds
    W->>D: mark the job done
  else it throws
    W->>D: try again later, or mark it dead
  end
```

The jobs are written in the same transaction as the change, in the context's database (the [outbox](/concepts/jobs-and-workers/), the queue of jobs kept in your database). If the use case throws, the job is tried again later, up to `attempts` times; after the last failure it is marked dead.

So a subscription is never lost when the process crashes: the job is in the database.

Delivery is *at least once*: if a worker dies in the middle of a job, another one takes it again. What the use case saves is still written once. Its first save records the event in the `newt_inbox` table of its own context, in the same transaction as its writes. When the job runs again, newt finds the event there, skips the use case and marks the job done.

:::caution[What can run twice]
The inbox covers what the use case saves through its repositories. Anything it does outside the database, such as sending an email or calling an API, can run twice. So can a second save, if the use case saves in two transactions: the inbox goes with the first one. Make those steps safe to repeat. The lint rule `worker-one-write` holds it: a use case a worker runs writes once, with one `persist([…])` for a list, and last.
:::

There is no order between jobs: two events can be handled in a different order than they happened.

## Reacting to another module's events

A module can subscribe to the events of another module of the same context. The use case that runs is still its own:

```ts
tasks.on(deps.project.events.created, 'addFirstTask', created => [
  { projectId: created.id },
])
```

Its queue is `task.addFirstTask_on_project.created`.

`project` is the module `task` is given as a dependency (see [Services and dependencies](/concepts/services-and-deps/)): a module reaches another's events through it, never importing them. Of another module, a file imports only what its `index.ts` offers, by its folder (`'../project'`); the lint rule `module-imports` refuses its `events/` files.

This is how a module changes its data because of what another did: the other emits an event, and this one reacts to it in its own workers. When it is the other way round, and a module's own save should change another module that cannot use it, the module that saves defers a [flow](/concepts/flows/) whose steps call the other's use cases. See [the write rule](/concepts/use-cases/#the-write-rule).

:::note
A module can also react to an event of a module another context publishes: `newt add subscription billing/invoice <use-case> --on work/workspace/archived` writes `invoices.on(deps.work.workspace.events.archived, …)`. See [Contexts and modules](/concepts/contexts-and-modules/#how-contexts-talk-to-each-other).
:::

## Listeners that are not saved

An event's `subscribe` method also takes a handler that runs in memory, right after the commit, on the same instance:

```ts
tasks.events.completed.subscribe(
  payload => console.log('completed', payload.id),
  { strategy: 'fire-and-forget' },
)
```

No job is saved. If the handler throws, newt logs the error and does nothing more. Use it only for things you can afford to lose; for real work, use `module.on`.

## In tests

The test context runs jobs in the background. `context.settle()` waits until every queued job is done:

```ts title="src/contexts/tasks/modules/task/task.module.test.ts"
test('notifyAssignee runs on task.created', async () => {
  await tasks.create({ name: 'First' })
  await context.settle()

  const queued = await context.base.database.outbox.list()
  expect(
    queued.find(
      each => each.queue === 'notification.notifyAssignee_on_task.created',
    )?.status,
  ).toBe('done')
})
```

See [Testing](/guides/testing/).

## With the CLI

`newt add event` writes the event file:

```sh
newt add event tasks/task completed
```

It creates `events/task-completed.ts`, whose payload is the entity's schema. Track it from an entity method yourself, `this.trackEvent(new Task_Completed(this.data))`; newt adds it to `eventsOf`. See [newt add event](/reference/cli/add-event/).

`newt add subscription` runs an existing use case on an event of a module it uses:

```sh
newt add subscription tasks/notification notify-assignee --on task/completed
```

It writes the line in `notification.workers.ts` and calls `registerNotificationWorkers` from `initialize`. It gives the event's id as `taskId` when the use case's input schema picks that field, and as `id` otherwise. For a `created` event, when the use case takes no input, it also writes a test. It refuses the module's own events: see [Flows](/concepts/flows/). See [newt add subscription](/reference/cli/add-subscription/).
