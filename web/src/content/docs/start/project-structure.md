---
title: Project structure
description: Every file and folder of a newt project, and what it is for.
sidebar:
  order: 4
---

A newt project has the same layout every time: a few files at the root, the backend's wiring in `src/`, and one folder per context in `src/contexts/`. This page lists them all.

The tree is from a project with one context, `tasks`, two modules, `task` and `project`, and one of each piece the CLI can add.

## The tree

```txt
newthub/
├── .env
├── .env.example
├── .gitignore
├── AGENTS.md
├── CLAUDE.md
├── eslint.config.ts
├── package.json
├── tsconfig.json
├── docs/newt/                         newt's guides for AI agents, linked from AGENTS.md
│   ├── README.md                      how to work: commands, layout, rules, which guide to read
│   ├── modules.md
│   ├── data.md
│   ├── modules-together.md
│   ├── http.md
│   ├── testing.md
│   ├── contexts.md
│   ├── pages.md
│   ├── front.md
│   └── lint.md
├── data/                              created on the first start
│   ├── databases/tasks/tasks.sqlite
│   └── files/tasks/
└── src/
    ├── index.ts
    ├── index.test.ts
    ├── auth.ts
    └── contexts/
        ├── contexts.ts
        └── tasks/
            ├── tasks.context.ts
            ├── pages/                     the screens the backend paints, if it has them
            │   ├── tasks.pages.ts
            │   ├── signed-in.ts
            │   ├── task-list/
            │   │   ├── task-list.page.tsx
            │   │   ├── task-list.page.routes.ts
            │   │   └── task-rows/task-rows.region.tsx
            │   └── components/
            ├── migrations/
            │   ├── 00001_task_up.sql
            │   ├── 00001_task_down.sql
            │   ├── 00002_project_up.sql
            │   └── 00002_project_down.sql
            └── modules/
                ├── project/
                │   └── …
                └── task/
                    ├── index.ts
                    ├── task.ts
                    ├── task.fields.ts
                    ├── task.contract.ts
                    ├── task.repository.ts
                    ├── task.module.ts
                    ├── task.module.test.ts
                    ├── task.routes.ts
                    ├── task.deps.ts
                    ├── events/
                    │   ├── task-created.ts
                    │   └── task-completed.ts
                    ├── workers/
                    │   └── task.add-first-task.on.project.created.ts
                    ├── tasks/
                    │   └── task.remind-overdue.ts
                    ├── errors/
                    │   ├── task-not-found.ts
                    │   ├── already-done.ts
                    │   └── invalid-priority.ts
                    ├── attributes/
                    │   ├── task-id.ts
                    │   ├── priority.ts
                    │   └── priority.test.ts
                    └── services/
                        └── due-dates.ts
```

## How the files connect

Each file opens the next one, from `index.ts` down to the modules:

```mermaid
flowchart TD
  index[index.ts] --> contexts[contexts.ts]
  contexts --> ctx[tasks.context.ts]
  ctx --> auth[auth.ts]
  ctx --> task[task.module.ts]
  task --> routes[task.routes.ts]
  task --> repo[task.repository.ts]
```

- `index.ts` has `startBackend`: it opens every context with `openContexts` and serves them with `runContexts`. Run as a program, it starts it on `PORT`.
- `contexts/contexts.ts` opens each context, one line per context.
- `tasks.context.ts` says where it answers (`siteOf('tasks')`), opens the database, the files and the router in `open` with `ContextBase.open`, gives the router `authenticate` (`auth.ts`), creates the modules in `initialize`, handing each the ones it uses, and returns the context. A module registers its routes and its workers when it is created.

## Root files

| File | What it is for |
|---|---|
| `package.json` | dependencies and scripts |
| `tsconfig.json` | TypeScript settings |
| `eslint.config.ts` | newt's lint rules |
| `.env` | your local settings and secrets |
| `.env.example` | the same keys, without secrets |
| `.gitignore` | keeps `node_modules`, `.env` and `data` out of git |
| `AGENTS.md` | for AI agents: newt's block on top, between `<!-- newt:start -->` and `<!-- newt:end -->`, sends them to `docs/newt/README.md`; below it, your project's own instructions |
| `CLAUDE.md` | points to `AGENTS.md` |
| `docs/newt/` | newt's guides: `README.md` (how to work, the commands, the layout, the rules) and one per task: modules, data, modules together, HTTP, testing, contexts and lint |

The scripts in `package.json`:

| Script | Runs |
|---|---|
| `bun run dev` | the backend, restarted on every change |
| `bun run start` | the backend, once |
| `bun run test` | the tests |
| `bun run typecheck` | the type checker (`bun check -b`) |
| `bun run lint` | newt's lint |

`.env` holds `PORT`, `PUBLIC_URL`, `FILES_SECRET`, and two lines per context: `<CONTEXT>_DATABASE` and `<CONTEXT>_FILES`. `newt init` writes a random `FILES_SECRET`. See [configuration](/reference/configuration/).

:::danger
`.env` holds secrets and is not committed. Commit `.env.example`, and keep its secrets empty.
:::

## `data/`

Where the backend keeps its data on your machine. It appears on the first start.

- `data/databases/<context>/<context>.sqlite`: each context's SQLite database. The `-shm` and `-wal` files next to it belong to SQLite.
- `data/files/<context>/`: each context's uploaded files.

Delete `data/` to start again from empty databases. Tests never use it: they run in memory.

## `src/`

| File | What it is for |
|---|---|
| `index.ts` | `startBackend`: opens the contexts and serves them, on `PORT` |
| `index.test.ts` | checks that `/health-check` answers |
| `auth.ts` | `authenticate`: who is calling |
| `contexts/contexts.ts` | the list of contexts the backend opens |
| `test-database.ts` | on Postgres or MySQL only: the database of the module tests |

- `index.ts` also picks the cluster, which is what several instances of the backend share, when it is not the one in memory. See [running several instances](/guides/scaling/).
- `startBackend(port, { data: 'memory' })` keeps everything in memory, for tests: each database with its migrations, and the files.
- `auth.ts` is explained in [authentication](/guides/authentication/).

## A context: `src/contexts/<context>/`

| Path | What it is for |
|---|---|
| `<context>.context.ts` | opens the context: where it answers, database, router, storage in `open`, modules in `initialize` |
| `migrations/` | SQL files that create and change the tables |
| `modules/` | one folder per module |
| `pages/` | the screens the backend paints: a folder per page, its regions, actions and components inside it; `<context>.pages.ts` registers each page at its path. See [building pages](/guides/pages/) |
| `scopes/` | the context's [scopes](/concepts/actor-and-scope/#scope), such as the current workspace; no command writes it |

- Migrations come in pairs: `<number>_<table>_up.sql` makes the change, `<number>_<table>_down.sql` undoes it. The backend runs the pending ones when it opens the database. See [database and migrations](/concepts/database/).
- The context's routes live under `/<context>/api/`, and its app, if you [give it one](/guides/app/), or its pages, if its base has `pages` (an `HttpRouter`), at `/<context>`: one or the other there, and other apps or files at paths of their own under it.

## A module: `modules/<module>/`

### The files every module has

| File | What it is for |
|---|---|
| `<module>.ts` | the entity: one task and its rules |
| `<module>.fields.ts` | what a task is: its fields and their rules, which the entity and its events check |
| `<module>.contract.ts` | what crosses the module: its DTO, what each use case takes, the filter and the sort |
| `<module>.repository.ts` | saves and loads tasks |
| `<module>.module.ts` | the module class: its use cases |
| `<module>.routes.ts` | the HTTP routes, each calling one use case |
| `<module>.module.test.ts` | the module's tests |
| `index.ts` | what other modules may import of it: its module's type, the types of its contract, its errors |

See [entities](/concepts/entities/), [schemas and DTOs](/concepts/schemas-and-dtos/), [repositories](/concepts/repositories/), [use cases](/concepts/use-cases/) and [HTTP and routes](/concepts/http/).

### Files that appear when you need them

| File | Added by | What it is for |
|---|---|---|
| `<module>.deps.ts` | `newt add deps` | the other modules this one uses |
| `workers/<module>.<use-case>.on.<module>.<event>.ts` | `newt add worker` | a use case run on an event of another module |
| `tasks/<module>.<use-case>.ts` | `newt add task` | a use case run on a cron |

See [services and dependencies](/concepts/services-and-deps/), [events and subscriptions](/concepts/events/) and [scheduled tasks](/concepts/schedules/).

### Folders

| Folder | What it holds |
|---|---|
| `events/` | one file per event, such as `task.completed` |
| `errors/` | one file per error the module throws |
| `attributes/` | values with rules, such as an id or a priority |
| `services/` | logic several use cases share |
| `workers/` | one file per worker, such as `task.add-first-task.on.project.created.ts` |
| `tasks/` | one file per scheduled task, such as `task.remind-overdue.ts` |

- Every module starts with an id value object (`task-id.ts`), a `created` event and a `not-found` error.
- A value object comes with its test and its own error, such as `priority.test.ts` and `invalid-priority.ts`.

See [events](/concepts/events/), [errors](/concepts/errors/), [value objects](/concepts/value-objects/) and [services](/concepts/services-and-deps/).

:::tip
You rarely create these files by hand. `newt add` writes each one in its place, and the lint tells you when something is somewhere else.
:::
