---
title: newt add subscription
description: Runs a use case of a module each time an event of a module it uses happens.
sidebar:
  order: 8
---

`newt add subscription` makes a use case run after an event of another module, such as notifying the assignee when a task is completed. The use case runs later as a job: a pending piece of work kept in a queue in your database (the *outbox*).

## Usage

```sh
newt add subscription <context>/<module> <use-case> --on <event> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/module` | A module of the backend, as in `tasks/notification` |
| `use-case` | A use case of that module, as in `notify-assignee` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--on <event>` | required | The event it runs on: of a module of its context it uses, `task/completed`, or of a module another context publishes, `auth/user/created` |
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

```sh
newt add subscription tasks/notification notify-assignee --on task/completed
```

```text
  created  src/contexts/tasks/modules/notification/notification.workers.ts
  updated  src/contexts/tasks/modules/notification/notification.module.ts

Warnings:
  newt cannot tell how to make completed happen for notifyAssignee, so it wrote no test of notifyAssignee on it: write one in notification.module.test.ts
  notifyAssignee is given the id of task's entity as its id: change what it takes from completed, in notification.workers.ts

Next steps:
  bun test src/contexts/tasks/modules/notification
```

```ts title="src/contexts/tasks/modules/notification/notification.workers.ts"
import type { Notification_Deps }   from './notification.deps'
import type { Notification_Module } from './notification.module'

export function registerNotificationWorkers(
  notifications: Notification_Module,
  deps: Notification_Deps,
): void {
  notifications.on(deps.task.events.completed, 'notifyAssignee', completed => [
    { id: completed.id },
  ])
}
```

- `<module>.workers.ts` is created if missing, and gets the line that subscribes the use case.
- `<module>.module.ts` gets a call to `register<Module>Workers(module, deps)`.
- When the use case takes an input, it receives `{ id }` from the event, or the id itself when its input is the entity's id (`TaskId`). When it takes none, it is called with nothing.
- On the `created` event, newt also writes a test that creates an entity and checks the job ran. For other events it warns instead.

## Next steps

- `bun test src/contexts/<context>/modules/<module>`

## Errors

- **Missing arguments or `--on`**: `newt add subscription takes the module, its use case and --on the event of another module`.
- **A use case the module does not have**: refused; add it with [`newt add use-case`](/reference/cli/add-use-case/).
- **The module's own event** (`--on completed`, or `--on task/completed` from `task`): refused. A module's events are for the others; what its own save should also do, it defers in that save as a [flow](/concepts/flows/).
- **A module it does not use**: refused; let it with [`newt add deps`](/reference/cli/add-deps/).
- **An event the other module does not have**: refused. Add it there with [`newt add event`](/reference/cli/add-event/).

See [Events and subscriptions](/concepts/events/), [Flows](/concepts/flows/) and [Jobs and workers](/concepts/jobs-and-workers/).
