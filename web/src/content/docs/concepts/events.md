---
title: Events and subscriptions
description: An event says that something happened; a subscription runs a use case when it does.
sidebar:
  order: 9
---

An event is a small record that says something happened in your app, such as "task completed". It lets other parts of the app react to it later, without the code that completed the task knowing about them.

## An event

You define an event as a class that extends `DomainEvent`: a name and a zod schema for what it carries (its *payload*).

```ts title="src/contexts/tasks/modules/task/events/task-completed.ts"
import { DomainEvent } from '@newt-js/core'
// --------------------------------------------------------
import { TaskFields }  from '../task.fields'

export class Task_Completed extends DomainEvent<typeof TaskFields> {

  static readonly eventName = 'task.completed'
  static readonly schema = TaskFields

}
```

`new Task_Completed(payload)` checks the payload against the schema and throws `InvalidEvent` if it does not pass.

Every event carries:

| Field | What it is |
|---|---|
| `name` | the name you gave it, `task.completed` |
| `payload` | what the schema parsed, as JSON: each value object, its value |
| `data` | the payload as the schema makes it, value objects and all: what a worker is given |
| `occurredAt` | when it was made, an ISO date |

### Names

An event is named `<module>.<what happened>`, in camelCase: `task.completed`, `project.created`. The name is part of the queue of every subscription to it. If you rename an event, jobs already waiting under the old name have no worker left, and newt logs a warning about them.

### What a payload can hold

The payload is saved as JSON and read again later, so its schema must give back exactly what it takes:

- Only JSON values: strings, numbers, booleans, `null`, arrays and plain objects.
- No `.transform()` and no `.default()`.
- [Value objects](/concepts/value-objects/) as their `schema()`: the payload holds their value, and a worker gets the object again.

:::tip
`newt add event` gives the event the entity's fields, `TaskFields`, so the payload is the entity as it was changed. A smaller payload is a schema of its own, field by field, as `z.object({ id: TaskFields.shape.id })`: the use case that reacts reads the rest from the database.
:::

## Emitting an event

An event goes out only when an entity records it, with `trackEvent`, in the method that makes the change. Say `TaskFields` has a `doneAt` field (see [Entities](/concepts/entities/#changing-it)):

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
async completeTask(input: TaskCompleteTaskInput): Promise<TaskDTO> {
  const { id } = TaskCompleteTaskInput.parse(input)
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

## Making events public: events

A module lists the events others may react to in its `events` field, one `DomainEventEmitter` each:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
readonly events = {
  created: new DomainEventEmitter(this.bus, Task_Created),
  completed: new DomainEventEmitter(this.bus, Task_Completed),
}

readonly routes

private constructor(
  base: ContextBase,
  private readonly repository: Task_Repository,
  private readonly deps: Task_Deps,
) {
  super('task', base, deps)
  this.routes = registerTaskRoutes(base.router, this, deps)
}
```

A `DomainEventEmitter` is an event class bound to the bus of the context that publishes it, `this.bus`. So a module of another context can subscribe to it too.

Each key becomes something you can subscribe to: `tasks.events.completed`. Its `index.ts` also exports the event class as a type, so a worker of another module can type its payload:

```ts title="src/contexts/tasks/modules/task/index.ts"
export type { Task_Completed } from './events/task-completed'
```

## Subscriptions

A subscription runs a use case of a module each time an event of another module happens. You write it as a *worker*: a class in the reacting module's `workers/` folder, one file each, named after what it runs and on what. Here `notification`, which uses `task`, tells the assignee when a task is completed:

```ts title="src/contexts/tasks/modules/notification/workers/notification.notify-assignee.on.task.completed.ts"
import { Worker }                    from '@newt-js/core'
// --------------------------------------------------------
import type { Task_Completed }       from '../../task'
import type { Notification_Deps }    from '../notification.deps'
import type { Notification_Module }  from '../notification.module'

export class Notification_NotifyAssignee_On_Task_Completed extends Worker<Notification_Module, Notification_Deps> {

  event(deps: Notification_Deps) {
    return deps.task.events.completed
  }

  run(notifications: Notification_Module, completed: Task_Completed['data']) {
    return notifications.notifyAssignee({ taskId: completed.id.value })
  }

}
```

- `event(deps)` returns the event it runs on, from the `events` of a module it is given.
- `run(module, data, meta)` calls exactly one use case of its own module, with what the event carries. It is given `Task_Completed['data']`, value objects and all; another module's use case takes their value, `completed.id.value`.
- The class is named after its file: `notification.notify-assignee.on.task.completed.ts` holds `Notification_NotifyAssignee_On_Task_Completed` (lint `module-files`).

The module holds it in a field, named after the class without the module's prefix; its context runs it when it opens, with the deps the module was given:

```ts title="src/contexts/tasks/modules/notification/notification.module.ts"
export class Notification_Module extends Module {

  readonly notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed()

  readonly events
  // ...
```

:::note[Never its own events]
A module does not subscribe to its own events: they are for the others. What its own save should also do, it defers in that save as a [flow](/concepts/flows/). The lint rule `reaction-own-events` refuses a worker on them, such as `task.count-done.on.task.completed.ts`.
:::

### The third argument of `run`

`run` also gets `meta`, with what newt knows about the event:

| Field | What it is |
|---|---|
| `id` | the event's id |
| `name` | its name |
| `occurredAt` | when it happened |
| `actor` | the `userId` that emitted it, or `null` |
| `signal` | an `AbortSignal`, aborted when the worker stops |

```ts
run(notifications: Notification_Module, completed: Task_Completed['data'], meta: { actor: string | null }) {
  return notifications.notifyAssignee({ taskId: completed.id.value, completedBy: meta.actor })
}
```

:::caution
The use case runs later, with no signed-in actor and in no [scope](/concepts/actor-and-scope/#scope). Calling `currentActor()` inside it throws: pass `meta.actor` as an argument instead. To act inside an account, enter its scope from the payload, as `workspaceScope.run(workspaceId, …)`.
:::

### Options

A worker can say more:

| Member | What it does | Default |
|---|---|---|
| `when(payload)` | the use case runs only when it returns `true` | always |
| `attempts` | how many times it is tried before the job is marked dead | `5` |

```ts
export class Notification_NotifyAssignee_On_Task_Completed extends Worker<Notification_Module, Notification_Deps> {

  override readonly attempts = 3

  // event and run, as above
}
```

`when` is checked when the event is emitted: if it returns `false`, no job is queued at all.

Its queue is named after its class, `<module>.<useCase>_on_<event name>`: `notification.notifyAssignee_on_task.completed`. The queue name is how newt finds the jobs of a subscription, so renaming a worker's file and class leaves the jobs waiting under the old name without a worker.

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

```ts title="src/contexts/tasks/modules/task/workers/task.add-first-task.on.project.created.ts"
export class Task_AddFirstTask_On_Project_Created extends Worker<Task_Module, Task_Deps> {

  event(deps: Task_Deps) {
    return deps.project.events.created
  }

  run(tasks: Task_Module, created: Project_Created['data']) {
    return tasks.addFirstTask({ projectId: created.id.value })
  }

}
```

Its queue is `task.addFirstTask_on_project.created`.

`project` is the module `task` is given as a dependency (see [Services and dependencies](/concepts/services-and-deps/)): a module reaches another's events through it, never importing them. Of another module, a file imports only what its `index.ts` offers, by its folder (`'../project'`); the lint rule `module-imports` refuses its `events/` files.

This is how a module changes its data because of what another did: the other emits an event, and this one reacts to it in its own workers. When it is the other way round, and a module's own save should change another module that cannot use it, the module that saves defers a [flow](/concepts/flows/) whose steps call the other's use cases. See [the write rule](/concepts/use-cases/#the-write-rule).

:::note
A module can also react to an event of a module another context publishes: `newt add worker billing/invoice <use-case> --on work/workspace/archived` writes `workers/invoice.<use-case>.on.work.workspace.archived.ts`, whose `event(deps)` returns `deps.work.workspace.events.archived`. See [Contexts and modules](/concepts/contexts-and-modules/#how-contexts-talk-to-each-other).
:::

## Listeners that are not saved

An event's `subscribe` method also takes a handler that runs in memory, right after the commit, on the same instance:

```ts
tasks.events.completed.subscribe(
  payload => console.log('completed', payload.id),
  { strategy: 'fire-and-forget' },
)
```

No job is saved. If the handler throws, newt logs the error and does nothing more. Use it only for things you can afford to lose; for real work, use a worker.

With `{ strategy: 'broadcast' }`, the handler runs on every instance of the context instead, at most once on each: at once on the one that published, through the [cluster](/guides/scaling/#the-cluster) on the others. It is how a change saved on one instance reaches what the others keep in memory:

```ts
tasks.events.completed.subscribe(
  payload => cache.forget(payload.id),
  { strategy: 'broadcast', missed: () => cache.clear() },
)
```

It is not saved either: an instance disconnected from the cluster when the event is sent never runs it. `missed()`, if the subscription has one, is called when its instance may have missed events, as when it connects again or hears a message it cannot read. An event its instance could not send is lost for the others, and their `missed()` is not called: it is logged. With a `MemoryCluster`, the handler runs only on the instance where the event was published (see [the cluster](/guides/scaling/#the-cluster)).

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

It creates `events/task-completed.ts`, whose payload is the entity's fields, `TaskFields`. Track it from an entity method yourself, `this.trackEvent(new Task_Completed(this.data))`; newt adds it to the module's `events`. See [newt add event](/reference/cli/add-event/).

`newt add worker` runs an existing use case on an event of a module it uses:

```sh
newt add worker tasks/notification notify-assignee --on task/completed
```

It writes `workers/notification.notify-assignee.on.task.completed.ts`, adds the field `notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed()` to `notification.module.ts`, and exports `Task_Completed` as a type from `task`'s `index.ts`. It gives the event's id as `taskId` when the use case's input takes that field, and as `id` otherwise. For a `created` event, when the use case takes no input, it also writes a test. It refuses the module's own events: see [Flows](/concepts/flows/). See [newt add worker](/reference/cli/add-worker/).
