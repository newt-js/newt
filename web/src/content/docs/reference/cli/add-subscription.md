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
  notifyAssignee is given the id of task's entity as its id: change what it takes from completed, in notification.workers.ts, as { taskId: completed.id } when NotificationNotifyAssigneeSchema picks taskId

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
  notifications.on(
    deps.task.events.completed,
    'notifyAssignee',
    completed => [{ id: completed.id }],
  )
}
```

- `<module>.workers.ts` is created if missing, and gets the line that subscribes the use case.
- `<module>.module.ts` gets the call to `register<Module>Workers(module, deps)`, if missing.
- An event of another context comes through it: `deps.auth.user.events.created`.
- Running the command again for the same use case and event changes nothing.

### What the use case is given

| The use case | It is given |
|---|---|
| Takes no input | Nothing |
| Takes the entity's id itself (`TaskId`) | The event's id: `completed => [completed.id]` |
| Its input schema picks `<emitter>Id`, as `NoteSchema.pick({ workspaceId: true })` | The event's id as that field: `archived => [{ workspaceId: archived.id }]` |
| Any other input | The event's id as `id`: `completed => [{ id: completed.id }]`, with a warning |

`<emitter>Id` is named after the module whose event it is: `workspaceId` for `--on workspace/archived`, `userId` for `--on auth/user/created`. So a use case that acts on every note of a workspace is given the workspace's id:

```sh
newt add subscription work/note archive-in-workspace --on workspace/archived
```

```ts title="src/contexts/work/modules/note/note.workers.ts"
  notes.on(
    deps.workspace.events.archived,
    'archiveInWorkspace',
    archived => [{ workspaceId: archived.id }],
  )
```

## Warnings

- On the `created` event of a module of its context, for a use case that takes no input, newt also writes a test that creates an entity and checks the job ran. For any other event or use case it warns instead: `newt cannot tell how to make <event> happen for <useCase>, so it wrote no test of <useCase> on it: write one in <module>.module.test.ts`.
- A use case given the event's id as `id`: `<useCase> is given the id of <emitter>'s entity as its id: change what it takes from <event>, in <module>.workers.ts, as { <emitter>Id: <event>.id } when <Schema> picks <emitter>Id`.

## Next steps

- `bun test src/contexts/<context>/modules/<module>`

## Errors

- **Missing arguments or `--on`**: `newt add subscription takes the module, its use case and --on the event of another module`.
- **A use case the module does not have**: `Notification_Module has no use case notifyAssignee: add it with newt add use-case tasks/notification notify-assignee`.
- **The module's own event** (`--on completed`, or `--on task/completed` from `task`): refused. A module's events are for the others; what its own save should also do, it defers in that save as a [flow](/concepts/flows/).
- **A module its context does not have**: refused.
- **A module it does not use**: `notification does not use task: let it with newt add deps tasks/notification task`.
- **A context it does not use**: refused the same way; let it with [`newt add deps`](/reference/cli/add-deps/) `<context>/<module> <other-context>`.
- **A module the other context does not publish**: `auth does not publish user: publish it with newt publish auth/user`.
- **An event the other module does not have**: `task has no event <event>`. Add it there with [`newt add event`](/reference/cli/add-event/).

See [Events and subscriptions](/concepts/events/), [Flows](/concepts/flows/) and [Jobs and workers](/concepts/jobs-and-workers/).
