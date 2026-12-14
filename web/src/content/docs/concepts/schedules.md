---
title: Scheduled tasks
description: Run a use case at fixed times, such as every day at 9:00, once across all your instances.
sidebar:
  order: 10
---

A scheduled task runs a use case at fixed times, written as a cron expression. Use it for work nobody asks for with a request: daily reminders, nightly clean-ups, weekly reports.

## A scheduled task

You write it as a class of the module's `tasks/` folder, one file each, named after the use case it runs: its cron, and a `run` that calls that use case.

```ts title="src/contexts/tasks/modules/task/tasks/task.remind-overdue.ts"
import { Task }              from '@newt-js/core'
// --------------------------------------------------------
import type { Task_Module }  from '../task.module'

export class Task_RemindOverdue_Task extends Task<Task_Module> {

  readonly cron = '0 9 * * *'

  run(tasks: Task_Module) {
    return tasks.remindOverdue()
  }

}
```

The use case is an ordinary one of the module:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
@UseCase()
async remindOverdue(): Promise<void> {
}
```

The module holds the task in a field, named after its use case plus `Task`; its context runs it when it opens, with its `base.schedules`:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
export class Task_Module extends Module {

  readonly remindOverdueTask = new Task_RemindOverdue_Task()

  readonly events
  // ...
```

When the time comes, the schedule emits an event named after it, and the task's use case runs from a job, as any subscription.

### Names

- The class is named after its file: `task.remind-overdue.ts` holds `Task_RemindOverdue_Task` (lint `module-files`).
- Its schedule is named `<module>.<useCase>`: `task.remindOverdue`.
- Each name is defined once per context. Adding the same task twice throws.
- Its queue is `task.remindOverdue_on_task.remindOverdue`.

### What the use case gets

Nothing: `run(module)` calls the use case with no input, since a schedule gives none.

The use case runs with no [actor](/concepts/actor-and-scope/) and in no scope. To read the rows of every account from a scoped repository, pass `{ everyScope: true }`.

## Cron expressions

A cron expression has five fields, separated by spaces:

```text
minute  hour  day-of-month  month  day-of-week
0-59    0-23  1-31          1-12   0-7
```

Each field takes:

| Form | Example | Means |
|---|---|---|
| `*` | `*` | every value |
| a number | `9` | that value |
| a range | `1-5` | from 1 to 5 |
| a list | `0,30` | each of them |
| a step | `*/15`, `10-50/10`, `5/15` | every 15, from the start |

In day-of-week, both `0` and `7` are Sunday. When both day-of-month and day-of-week are restricted (neither starts with `*`), a day matches if it fits either one, as in classic cron.

Some examples:

| Cron | Runs |
|---|---|
| `0 9 * * *` | every day at 09:00 |
| `*/15 * * * *` | every 15 minutes |
| `0 3 * * 1-5` | Monday to Friday at 03:00 |
| `0 0 1 * *` | the first of each month at 00:00 |

Names (`MON`, `JAN`), `@daily`, `?`, `L` and `#` are not supported. A wrong expression throws when the module is built, so the app does not start.

### Time zone

Every cron runs in **UTC**. There is no time zone option.

:::caution
`0 9 * * *` is 09:00 UTC, not 09:00 where your users are. Convert the hour yourself, and remember that daylight saving time moves local time but not UTC.
:::

## What runs it

Each context starts its schedules when [`runContexts`](/concepts/http/#running-the-server) starts it, alongside its [worker](/concepts/jobs-and-workers/). There is no separate process to run.

The schedules look at the clock at least once a minute, and sooner when the next run is closer. A run starts within about a minute of its time.

Each time it looks, it does this for every schedule:

```mermaid
flowchart TD
  A[Find the latest due time] --> B{Row in newt_schedule_tick?}
  B -- no --> C[Record the time, run nothing]
  B -- yes, older --> D[Update the row and emit the event]
  B -- yes, same --> E[Nothing to do]
  D --> F[One job per subscription]
  F --> G[A worker runs the use case]
```

Updating the row and emitting the event happen in one transaction, and the job runs with the same retries as any [job](/concepts/jobs-and-workers/).

### Once across instances

When you run several instances, each one looks at the clock. Only one wins: the row in `newt_schedule_tick` has a version, and only the first instance to update it emits the event. The use case runs once per due time, whatever the number of instances.

### The first run, and missed runs

- The first time a schedule is seen by a database (no row yet), newt only records its latest due time. The first real run is the next one.
- If the app was down when runs were due, it runs **once** when it comes back, for the latest of them, not once per missed run.

:::note
Since a run goes through a job, it follows job rules: it can be retried, and it is delivered at least once. What the use case saves is written once, as for any [event](/concepts/events/#what-happens-when-an-event-is-emitted); what it does outside the database, such as sending an email, can happen twice.
:::

## In tests

The test context does not tick on its own. Call `schedules.tick()`, move the test clock, and wait for the jobs:

```ts title="src/contexts/tasks/modules/task/task.module.test.ts"
test('remindOverdue runs at 0 9 * * *', async () => {
  await context.base.schedules.tick()
  context.clock.advance(366 * 24 * 60 * 60 * 1000)
  await context.base.schedules.tick()
  await context.settle()

  const queued = await context.base.database.outbox.list()
  expect(
    queued.find(
      each => each.queue === 'task.remindOverdue_on_task.remindOverdue',
    )?.status,
  ).toBe('done')
})
```

The first `tick()` records the starting point; the second, a year later, finds a run due. See [Testing](/guides/testing/).

## With the CLI

`newt add task` writes the use case and the task that runs it:

```sh
newt add task tasks/task remind-overdue --cron "0 9 * * *"
```

It adds an empty `remindOverdue` use case to the module, creates `tasks/task.remind-overdue.ts`, adds the field `remindOverdueTask = new Task_RemindOverdue_Task()` to the module, and writes a test. The use case may not take an input, since a schedule gives none. See [newt add task](/reference/cli/add-task/).
