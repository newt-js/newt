---
title: newt add deps
description: Lets a module use another module of its context, or another context whole.
sidebar:
  order: 13
---

`newt add deps` lets one module call another module of the same context, such as a task reading its project, or another context whole, such as a task reading a user of `auth`. What it uses is passed in when the context starts.

## Usage

```sh
newt add deps <context>/<module> <module | context> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/module` | The module that uses the other, as in `tasks/task` |
| `module` or `context` | Another module of the same context, as in `project`, or another context of the backend, by its name alone, as in `auth` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## A module of its context

```sh
newt add deps tasks/task project
```

```text
  created  src/contexts/tasks/modules/task/task.deps.ts
  updated  src/contexts/tasks/modules/task/task.module.ts
  updated  src/contexts/tasks/modules/task/task.routes.ts
  updated  src/contexts/tasks/tasks.context.ts

Next steps:
  call it in a use case of task: this.deps.project
  when tasks live under a project, hang task's routes from deps.project.routes.one in task.routes.ts, keeping router in its head; newt add route takes such paths, as --path /projects/:projectId/tasks
  bun test src/contexts/tasks/modules/task
```

```ts title="src/contexts/tasks/modules/task/task.deps.ts"
import type { Project_Module } from '../project'

export type Task_Deps = {
  project: Project_Module
}
```

```ts title="src/contexts/tasks/tasks.context.ts"
  static initialize(
    base: ContextBase,
    router: HttpRouter,
  ): Tasks_Context {
    const project = Project_Module.initialize(base, router)
    const task = Task_Module.initialize(base, router, {
      project,
    })
    return new Tasks_Context(base, { task, project })
  }
```

- `<module>.deps.ts` is created if missing, and gets the module it uses, imported from its `index.ts`.
- `<module>.module.ts` takes `Task_Deps` in `initialize` and its constructor, keeps it as `this.deps`, and passes it to its routes.
- `<module>.routes.ts` takes `deps` too, so its routes can hang from the other module's group.
- `<context>.context.ts` passes the module in, and orders the modules so each starts after the ones it uses.

## Another context

The module uses the other context whole, and reaches only the modules that context [publishes](/reference/cli/publish/).

```sh
newt add deps tasks/task auth
```

```text
  updated  src/contexts/tasks/modules/task/task.deps.ts
  skipped  src/contexts/tasks/modules/task/task.module.ts (up to date)
  skipped  src/contexts/tasks/modules/task/task.routes.ts (up to date)
  updated  src/contexts/tasks/tasks.context.ts
  updated  src/contexts/contexts.ts
  updated  src/contexts/tasks/modules/notification/notification.module.test.ts
  updated  src/contexts/tasks/modules/project/project.module.test.ts
  updated  src/contexts/tasks/modules/task/task.module.test.ts

Next steps:
  call a module auth publishes in a use case of task: this.deps.auth.<module>.<use case>
  auth publishes a module with newt publish auth/<module>
  bun test src/contexts/tasks/modules/task
```

```ts title="src/contexts/contexts.ts"
  const auth = await Auth_Context.open(platform, place)
  const tasks = await Tasks_Context.open(platform, place, {
    auth: auth.context,
  })
```

- `<module>.deps.ts` gets `auth: Auth_Context`.
- `<context>.context.ts` gets a `Tasks_Uses` type with what the context is opened with, and hands `uses.auth` to the module.
- `src/contexts/contexts.ts` opens `auth` first and hands it to `tasks`.
- The tests of every module of the context, and of every context opened with it, open `auth` too, in memory.

## Next steps

- Call it in a use case: `this.deps.project`, or `this.deps.auth.user` for a module another context publishes.
- For a module of its context: when the module's entities live under the other's, hang its routes from `deps.<module>.routes.one` in `<module>.routes.ts`, keeping `router` in the head of the routes function. [`newt add route`](/reference/cli/add-route/#under-another-modules-path) takes such paths, as `--path /projects/:projectId/tasks`.
- For another context: publish the modules it should reach with [`newt publish`](/reference/cli/publish/).
- `bun test src/contexts/<context>/modules/<module>`

## Errors

- **Missing arguments**: `newt add deps takes the module and what it uses: another module of its context, by its name, or another context whole, by its name, …`.
- **A module of another context** (`auth/user`): refused; a module uses another context whole, by its name alone: `newt add deps tasks/task auth`.
- **The module itself**: `task cannot use itself`.
- **Its own context**: refused; it uses the other modules of its context by their name.
- **Neither a module of its context nor a context of the backend**: refused, naming [`newt add module`](/reference/cli/add-module/) and [`newt add context`](/reference/cli/add-context/).
- **A name it already uses for a context**: refused; a key of its deps names one thing.
- **A cycle of modules**: `project → task → project would be a cycle: modules never use each other, even through others. If it is to check who may go on at a path, the context gives its router a guard (router.guard), and no module uses the other`.
- **A cycle of contexts**: `… would be a cycle: contexts never use each other, even through others`.

See [Services and dependencies](/concepts/services-and-deps/).
