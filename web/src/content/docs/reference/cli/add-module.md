---
title: newt add module
description: Adds a module to a context, with its entity, use cases, endpoints, table and test.
sidebar:
  order: 4
---

`newt add module` adds one kind of thing to a context, such as `task` in `tasks`. It writes a working module: an entity, its fields and its contract, a repository, use cases to create, get, find, list a page and count, endpoints, a table and a test. The module starts unpublished: only the modules of its own context can use it.

## Usage

```sh
newt add module <context>/<module> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context` | A context of the backend, as in `tasks` |
| `module` | The module's name, singular, as in `task` or `price-change` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--plural <name>` | English rules | Its plural, when the rules get it wrong: `--plural people` |
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

- The plural names the endpoints (`/tasks`) and the module's variable (`tasks`).
- The rules add `s`, `es` after `s x z ch sh`, `ies` for a consonant plus `y`, and `es` for `-sis` words. `child`, `person`, `man`, `woman`, `mouse`, `goose`, `foot`, `tooth`, `quiz`, `news`, `series` and `species` are known.

## Name rules

- Lowercase letters and digits, words joined by `-`, starting with a letter: `task`, `price-change`. The plural follows the same form.
- Not a word JavaScript keeps (`class`, `delete`, `new`…).
- Not a name newt's generated code uses for something else (`module`, `base`, `router`, `events`, `id`, `entity`, `page`…).
- Not a field every context has: `name`, `base`, `start`, `stop`, `stop-worker` or `close`.
- Its plural cannot be `files`: `/<context>/files` serves the context's files.
- Not starting with `newt-`: tables starting with `newt_` are newt's own.
- The table name (`price_change`) fits in 63 characters, and its class name (`PriceChange`) in 50.

From `price-change`, newt makes `PriceChange`, `priceChange`, the table `price_change`, and the plural `priceChanges` / `price-changes`.

## What it writes

```sh
newt add module tasks/task
```

```text
  created  src/contexts/tasks/modules/task/attributes/task-id.ts
  created  src/contexts/tasks/modules/task/task.fields.ts
  created  src/contexts/tasks/modules/task/task.contract.ts
  created  src/contexts/tasks/modules/task/events/task-created.ts
  created  src/contexts/tasks/modules/task/errors/task-not-found.ts
  created  src/contexts/tasks/modules/task/task.ts
  created  src/contexts/tasks/modules/task/task.repository.ts
  created  src/contexts/tasks/modules/task/task.module.ts
  created  src/contexts/tasks/modules/task/task.api.ts
  created  src/contexts/tasks/modules/task/index.ts
  created  src/contexts/tasks/modules/task/task.module.test.ts
  created  src/contexts/tasks/migrations/00001_task_up.sql
  created  src/contexts/tasks/migrations/00001_task_down.sql
  removed  src/contexts/tasks/migrations/.gitkeep (the folder has its migrations now)
  updated  src/contexts/tasks/tasks.context.ts
  created  src/contexts/tasks/tasks.api.ts

Next steps:
  bun test src/contexts/tasks/modules/task
  its endpoints ask for a session: write authenticate in src/auth.ts to call them from outside the tests
  other contexts reach it only once tasks publishes it: newt publish tasks/task
```

- The migrations get the next number in the context's `migrations/` folder, and are written in the backend's SQL (SQLite, Postgres or MySQL).
- `<context>.context.ts` gets the line that starts the module in `initialize`, and keeps it in a private field.
- `<context>.api.ts`, the context's API, gets the module's endpoints: `[...task.api.endpoints]`. The first module of a context creates it, and adds `base.router.mount(tasksApi(modules))` to the context's constructor, right after `super(...)`.
- The first module of a context removes `migrations/.gitkeep`.
- `index.ts` is what other modules may import of it: its module's type, its DTOs and its errors.
- The use cases are `create`, `get`, `find`, `paginate` and `count`, and the event `created` is in the module's `events`: `created: new DomainEventEmitter(this.bus, Task_Created)`.
- The endpoints, in `<module>.api.ts`, are `POST /<plural>`, `GET /<plural>` and `GET /<plural>/:<module>Id`, under `/<context>/api`. The module builds its api in its constructor, `this.api = taskApi(this)`. Beside its `endpoints`, the api gives `collection`, `group('/<plural>')`, and `item`, `group('/<plural>/:<module>Id')`: the groups the endpoints of modules that live under it are written on (see [`newt add route`](/reference/cli/add-route/#under-another-modules-path)).
- Running the command again for the same module skips every file.

:::note
The generated endpoints need a signed-in caller. Until `authenticate` in `src/auth.ts` says who calls, they answer 401 outside the tests. See [Authentication](/guides/authentication/).
:::

## Next steps

- `bun test src/contexts/<context>/modules/<module>`
- Write `authenticate` in `src/auth.ts` to call the endpoints from outside the tests.
- To let other contexts use it, publish it with [`newt publish`](/reference/cli/publish/).

## Errors

- **Not `<context>/<module>`**: `newt add module takes the context and the module, as in newt add module auth/oauth-signing-key`.
- **A context the backend does not have**: `The backend has no context <context>: add it with newt add context <context>`.
- **A name that breaks the rules**: `'<name>' cannot name a module: …`, saying which rule.
- **A bad `--plural`**: `'<plural>' cannot be the plural of <module>`.
- **`<context>.context.ts` opens no database of newt's**: refused, since newt cannot tell in which SQL to write the table.

See [Contexts and modules](/concepts/contexts-and-modules/) and [Entities](/concepts/entities/).
