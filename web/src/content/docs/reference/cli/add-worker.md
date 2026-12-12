---
title: newt add worker
description: Runs a use case of a module each time an event of a module it uses happens.
sidebar:
  order: 8
---

`newt add worker` makes a use case run after an event of another module, such as notifying the assignee when a task is completed. The use case runs later as a job: a pending piece of work kept in a queue in your database (the *outbox*).

## Usage

```sh
newt add worker <context>/<module> <use-case> --on <event> [options]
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
newt add worker tasks/notification notify-assignee --on task/completed
```

```text
  created  src/contexts/tasks/modules/notification/workers/notification.notify-assignee.on.task.completed.ts
  updated  src/contexts/tasks/modules/notification/notification.module.ts
  updated  src/contexts/tasks/modules/task/index.ts

Warnings:
  newt cannot tell how to make completed happen for notifyAssignee, so it wrote no test of notifyAssignee on it: write one in notification.module.test.ts
  notifyAssignee is given the id of task's entity as its id: change what it takes from completed, in notification.notify-assignee.on.task.completed.ts, as { taskId: completed.id.value } when NotificationNotifyAssigneeInput takes taskId

Next steps:
  bun test src/contexts/tasks/modules/notification
```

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
    return notifications.notifyAssignee({ id: completed.id.value })
  }

}
```

- `workers/<module>.<use-case>.on.<module>.<event>.ts` is created, holding the worker class named after it. For an event of another context, its name says the context too: `workers/<module>.<use-case>.on.<context>.<module>.<event>.ts`.
- `<module>.module.ts` gets a field holding the worker, just before `readonly events`, with its import: `readonly notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed()`. Its context runs it when it opens.
- The emitting module's `index.ts` exports the event class as a type, `export type { Task_Completed } from './events/task-completed'`, so the worker can type its payload.
- An event of another context comes through its deps: `deps.auth.user.events.created`.
- Running the command again for the same use case and event changes nothing.

### What the use case is given

| The use case | It is given |
|---|---|
| Takes no input | Nothing |
| Takes the entity's id itself (`TaskId`) | The event's id: `notifications.notifyAssignee(completed.id.value)` |
| Its input takes `<emitter>Id`, as `z.object({ workspaceId: NoteFields.shape.workspaceId })` | The event's id as that field: `notes.archiveInWorkspace({ workspaceId: archived.id.value })` |
| Any other input | The event's id as `id`: `notifications.notifyAssignee({ id: completed.id.value })`, with a warning |

`<emitter>Id` is named after the module whose event it is: `workspaceId` for `--on workspace/archived`, `userId` for `--on auth/user/created`. So a use case that acts on every note of a workspace is given the workspace's id:

```sh
newt add worker work/note archive-in-workspace --on workspace/archived
```

```ts title="src/contexts/work/modules/note/workers/note.archive-in-workspace.on.workspace.archived.ts"
  run(notes: Note_Module, archived: Workspace_Archived['data']) {
    return notes.archiveInWorkspace({ workspaceId: archived.id.value })
  }
```

## Warnings

- On the `created` event of a module of its context, for a use case that takes no input, newt also writes a test that creates an entity and checks the job ran. For any other event or use case it warns instead: `newt cannot tell how to make <event> happen for <useCase>, so it wrote no test of <useCase> on it: write one in <module>.module.test.ts`.
- A use case given the event's id as `id`: `<useCase> is given the id of <emitter>'s entity as its id: change what it takes from <event>, in <worker file>, as { <emitter>Id: <event>.id.value } when <Input> takes <emitter>Id`.

## Next steps

- `bun test src/contexts/<context>/modules/<module>`

## Errors

- **Missing arguments or `--on`**: `newt add worker takes the module, its use case and --on the event of another module`.
- **A use case the module does not have**: `Notification_Module has no use case notifyAssignee: add it with newt add use-case tasks/notification notify-assignee`.
- **The module's own event** (`--on completed`, or `--on task/completed` from `task`): refused. A module's events are for the others; what its own save should also do, it defers in that save as a [flow](/concepts/flows/).
- **A module its context does not have**: refused.
- **A module it does not use**: `notification does not use task: let it with newt add deps tasks/notification task`.
- **A context it does not use**: refused the same way; let it with [`newt add deps`](/reference/cli/add-deps/) `<context>/<module> <other-context>`.
- **A module the other context does not publish**: `auth does not publish user: publish it with newt publish auth/user`.
- **An event the other module does not have**: `task has no event <event>`. Add it there with [`newt add event`](/reference/cli/add-event/).

See [Events and subscriptions](/concepts/events/), [Flows](/concepts/flows/) and [Jobs and workers](/concepts/jobs-and-workers/).
