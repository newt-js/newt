---
title: newt init
description: Creates a backend, or a monorepo with a first backend, in a new folder or in the current one.
sidebar:
  order: 1
---

`newt init` creates a new project: one backend, or a monorepo (several packages in one repository) with its first backend. newt makes backends, and later, with `newt add page`, `newt add region`, `newt add action`, `newt add dialog` and `newt add form`, the pages a context paints on the server. A context's screens are those pages or a frontend app, one or the other at its site's app path; the app, if any, is the project's own, and may be built on `@newt-js/client` and `@newt-js/react` (see [Serving an app](/guides/app/#build-it-with-newts-packages)).

## Usage

```sh
newt init [name] [options]
bun create newt [name] [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `name` | The project's folder and package name. `.` uses the current folder and names the package after it. |

Without a name, in an interactive terminal, `newt init` asks for it (suggesting `my-app`) and then asks `A backend or a monorepo?`. For a monorepo it also asks `Its first backend's name, or none?` (suggesting `api`): a name goes in `apps/`, a path such as `services/core` stays as it is, and `none` leaves the monorepo empty. Without a terminal, or with `--json`, the name is required.

## Options

| Option | Default | Meaning |
|---|---|---|
| `--db <database>` | `sqlite` | `sqlite`, `postgres`, `mysql` or `memory`: each context's database |
| `--files <storage>` | `local` | `local`, `s3` or `memory` |
| `--cluster <cluster>` | `memory` | `memory` or `valkey`: what the backend's instances share |
| `--port <port>` | `3000` | The port it serves on, 1 to 65535 |
| `--monorepo` | off | Makes a monorepo, empty unless `--backend` is given |
| `--backend <folder>` | none | The first backend's folder, as `apps/api`; with `--monorepo` only |

It also takes the [global flags](/reference/cli/overview/#global-flags).

- `--db` and `--files` decide what every context of the backend opens. See [Database and migrations](/concepts/database/) and [Files](/concepts/files/).
- `--cluster valkey` is for [running several instances](/guides/scaling/). Tests still use the memory cluster.

## Name rules

- Lowercase letters, digits and `- . _ ~`, with a letter or digit at each end. At most 214 characters. Not `node_modules`.
- A name that breaks them is refused with a suggestion: `My App` suggests `my-app`.
- `--backend` must be a folder inside the monorepo, and its last part follows the same rules.

## What it writes

```sh
newt init newthub
```

```text
  created  newthub/package.json
  created  newthub/tsconfig.json
  created  newthub/AGENTS.md
  created  newthub/eslint.config.ts
  created  newthub/docs/newt/README.md
  created  newthub/docs/newt/modules.md
  created  newthub/docs/newt/data.md
  created  newthub/docs/newt/modules-together.md
  created  newthub/docs/newt/http.md
  created  newthub/docs/newt/pages.md
  created  newthub/docs/newt/testing.md
  created  newthub/docs/newt/contexts.md
  created  newthub/docs/newt/lint.md
  created  newthub/docs/newt/front.md
  created  newthub/src/index.test.ts
  created  newthub/src/contexts/contexts.ts
  created  newthub/src/index.ts
  created  newthub/src/auth.ts
  created  newthub/.env
  created  newthub/.env.example
  created  newthub/.gitignore
  created  newthub/CLAUDE.md

Next steps:
  cd newthub
  bun install
  bun run dev
```

| File | When |
|---|---|
| `src/test-database.ts` | With `--db postgres` or `--db mysql`: the module tests' database, in memory unless `TEST_DATABASE_URL` is set |
| `.env`, `.env.example` | Always: `PORT`, plus the variables of `--files` (`PUBLIC_URL` and `FILES_SECRET` for `local`, the `S3_*` ones for `s3`) and of `--cluster valkey` (`VALKEY_URL`) |

What each file is for: [Project structure](/start/project-structure/). Every variable: [Configuration](/reference/configuration/).

### AGENTS.md and the guides

`AGENTS.md` starts with newt's block, between `<!-- newt:start -->` and `<!-- newt:end -->`: it says the backend is built with newt, the rules always in force (make each piece with newt's command line, do the next steps it prints, run `bun run typecheck`, `bun run test` and `bun run lint` after every change, never turn a lint rule off) and sends the agent to `docs/newt/README.md`. Below the block, the rest of `AGENTS.md` is yours: your project's own instructions. newt rewrites only its block, and puts it first in an `AGENTS.md` that was there already. `CLAUDE.md` points to `AGENTS.md`.

`docs/newt/README.md` tells a coding agent (or a person) how to work on the backend: a table of which command adds what, the backend's layout, how to decide where a thing goes (a field, a module or a context; a call, an event or a flow), the rules to keep in mind, and the guides beside it, one per kind of task:

| Guide | Read it before |
|---|---|
| `modules.md` | changing an entity, a use case, an error or a value object |
| `data.md` | adding a field, a migration, a filter, a read, or an id of another module |
| `modules-together.md` | making modules work together: deps, events, subscriptions, flows, schedules |
| `http.md` | adding routes, sign-in, guards, or data that belongs to one account |
| `pages.md` | adding or changing a page, a region, an action or a component of a context's screens |
| `testing.md` | writing or fixing a test |
| `contexts.md` | adding a context, using one from another, files, email, `.env` |
| `lint.md` | a lint error whose fix is not obvious |
| `front.md` | building a context's app: its screens, services, requests and look |

They are written for the backend's `--db`: `data.md` writes its migrations in that database's SQL, `testing.md` says how the module tests open the database (in memory, or on `TEST_DATABASE_URL` with Postgres and MySQL), and `contexts.md` lists the `.env` rows each context gets. With `--db memory`, they say there are no tables and no migrations.

### A monorepo

```sh
newt init newthub --monorepo --backend apps/api
```

The root gets its `package.json` (workspaces, and the `dev`, `test`, `typecheck` and `lint` scripts that run in every workspace), `AGENTS.md`, `.gitignore` and `CLAUDE.md`, and the backend goes in `--backend` with the same files as above. The root's `AGENTS.md` has newt's block too, with room for your instructions below it: the block points to each backend's own `AGENTS.md` and guides, and says to run newt's commands in the backend's folder or with `--backend <folder>`.

Without `--backend`, the monorepo is empty, its workspaces taking `apps/`, and the last next step is `bunx newt add backend apps/<name>`.

### In a folder that has files

`newt init .` or a folder that exists works too:

- Files already there are kept (`skipped`). `package.json` and `.env` only get what they lack.
- A `tsconfig.json`, `src/index.ts` or `src/auth.ts` that lacks what newt needs is kept, with a warning that says what to add.
- The `index.ts` that `bun init` writes, if unchanged, is removed, with its `"module"` key in `package.json`: the backend starts at `src/index.ts`.
- If the folder is a backend already, its database, files, cluster and `PORT` are kept over the options, with a warning for each that differs.
- Another `eslint.config.*` in the folder gives a warning.

## Next steps

1. `cd <name>` (unless you used `.`)
2. `bun install`
3. `bun run dev`, or `bunx newt add backend apps/<name>` in an empty monorepo

## Errors

- **A bad name**: `'<name>' cannot name a folder and a package`, with a suggestion.
- **No name, and no terminal to ask in**: `newt init needs the project's name: newt init <name>, or newt init . for this folder`.
- **More than one name**: `newt init takes one name, and was given …`.
- **`--backend` without `--monorepo`**: `--backend says where a monorepo has its first backend: add --monorepo`.
- **`--backend` outside the monorepo, or its root**: `--backend <folder> is not a folder inside the monorepo, as apps/api is`.
- **A monorepo already, without `--monorepo`**: refused; add a backend to it with [`newt add backend`](/reference/cli/add-backend/).
- **Inside a monorepo**: refused; use [`newt add backend`](/reference/cli/add-backend/) instead.
- **Inside another backend**: refused; make the project in a folder of its own.
- **`--monorepo` on a backend folder**: refused; a monorepo goes in a folder of its own.
- **A bad `--db`, `--files`, `--cluster` or `--port`**: refused, listing the accepted values.
