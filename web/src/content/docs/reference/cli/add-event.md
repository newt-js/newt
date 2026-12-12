---
title: newt add event
description: Adds an event to a module, in its events folder.
sidebar:
  order: 7
---

`newt add event` adds a record of something that happened in a module, such as a task being completed. Other parts of the app can then react to it.

## Usage

```sh
newt add event <context>/<module> <event> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/module` | A module of the backend, as in `tasks/task` |
| `event` | What happened, as in `completed` or `price-changed` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## Name rules

- Lowercase letters and digits, words joined by `-`, starting with a letter.
- It does not repeat the module: in `tasks/task`, `completed`, not `task-completed`. The file is named `task-completed.ts` anyway.
- Not `module`, `repository` or `deps`: `Task_Module`, `Task_Repository` and `Task_Deps` are the module's own.

## What it writes

```sh
newt add event tasks/task completed
```

```text
  created  src/contexts/tasks/modules/task/events/task-completed.ts
  updated  src/contexts/tasks/modules/task/task.module.ts

Next steps:
  emit it from a method of the entity: this.trackEvent(new Task_Completed(this.data))
```

```ts title="src/contexts/tasks/modules/task/events/task-completed.ts"
import { DomainEvent } from '@newt-js/core'
// --------------------------------------------------------
import { TaskSchema }  from '../task.schema'

export class Task_Completed extends DomainEvent<typeof TaskSchema> {

  static readonly eventName = 'task.completed'
  static readonly schema = TaskSchema

}
```

The event carries the whole entity, as `TaskSchema` says. If the module has no `TaskSchema` in `<module>.schema.ts`, the event's schema is `z.object({ id: z.string() })` instead.

## Next steps

- Emit it from a method of the entity, with the entity's data: `this.trackEvent(new Task_Completed(this.data))`. The module's `create` does the same for `created`: `task.trackEvent(new Task_Created(task.data))`.
- newt adds it to the module's `events` in `<module>.module.ts`, as `completed: new DomainEventEmitter(this.bus, Task_Completed)`, so other modules can subscribe.

## Errors

- **Missing arguments**: `newt add event takes the module and the event, as in newt add event sales/order shipped`.
- **A name that repeats the module**: `'task-completed' repeats the module: name it completed, and it becomes Task_Completed in events/task-completed.ts`.
- **`module`, `repository` or `deps`**: `'module' cannot name an event: Task_Module is the module's own; name it by what happened, as in shipped`.
- **A context or module that is not there**: refused, naming the command that adds it.

See [Events and subscriptions](/concepts/events/).
