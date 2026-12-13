---
title: newt add use-case
description: Adds a use case to a module, with its input and its test.
sidebar:
  order: 5
---

`newt add use-case` adds one thing a module does, such as completing a task. It writes a method that reads the entity by its id, saves it and returns it, ready for you to fill in.

## Usage

```sh
newt add use-case <context>/<module> <use-case> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/module` | A module of the backend, as in `tasks/task` |
| `use-case` | The use case's name, as in `complete-task` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## Name rules

- Lowercase letters and digits, words joined by `-`, starting with a letter: `complete-task` becomes the method `completeTask`.
- Not `count`, `find`, `get`, `paginate` or `search`: newt's lint shapes those reads.
- Not `name`, `useCaseRunner`, `on`, `deps` or `events`, which every module has, nor a word JavaScript keeps.
- Not a name the module already has as a member, or whose input (`TaskCompleteTaskInput`) is already in `<module>.contract.ts`.

## What it writes

```sh
newt add use-case tasks/task complete-task
```

```text
  updated  src/contexts/tasks/modules/task/task.contract.ts
  updated  src/contexts/tasks/modules/task/task.module.ts
  updated  src/contexts/tasks/modules/task/task.module.test.ts
  updated  src/contexts/tasks/modules/task/index.ts

Next steps:
  change the task by a method of its entity, in task.ts, and call it before persist in completeTask
  it reads one task by its id: when it acts by another field (every task of a parent), take that field in TaskCompleteTaskInput, read them with find, persist them together, and fix its test
  bun test src/contexts/tasks/modules/task
```

The input it adds to the contract, before the filter, and the method:

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
export const TaskCompleteTaskInput = z.object({
  id: TaskFields.shape.id,
})
export type TaskCompleteTaskInput = z.input<typeof TaskCompleteTaskInput>
```

```ts title="src/contexts/tasks/modules/task/task.module.ts"
  @UseCase()
  async completeTask(input: TaskCompleteTaskInput): Promise<TaskDTO> {
    const { id } = TaskCompleteTaskInput.parse(input)
    const [task] = await this.repository.find({ id }, { limit: 1 })
    if (!task) {
      throw new TaskNotFound()
    }
    await this.repository.persist(task)
    return task.toDTO()
  }
```

`index.ts` exports its input's type, `TaskCompleteTaskInput`, for the modules that call it. The test checks that the use case reads the task by its id and returns it. Running the command again for the same use case changes nothing.

## Next steps

- Change the entity with a method of its own, in `<module>.ts`, and call it before `persist`.
- It reads one entity by its id. When it acts by another field, such as every task of a project, take that field in its input (`projectId: TaskFields.shape.projectId`), read them with `find`, persist them together, and fix its test.
- `bun test src/contexts/<context>/modules/<module>`

## Errors

- **Missing arguments**: `newt add use-case takes the module and the use case, as in newt add use-case sales/order mark-paid`.
- **A context or module that is not there**: refused, naming the command that adds it.
- **A read's name** (`count`, `find`, `get`, `paginate`, `search`): refused; name the use case by what it does.
- **A name the module already uses**: `Task_Module has completeTask already: name the use case by what else it does`, or its input is already in `<module>.contract.ts`.
- **A name every module or JavaScript keeps**: `'<name>' cannot name a use case: … is a name every module or JavaScript keeps`.

See [Use cases](/concepts/use-cases/).
