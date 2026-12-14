---
title: Overview
description: How to run the newt command line, the flags every command takes, and what it prints.
sidebar:
  order: 0
---

`newt` is the command line that creates a backend and adds its pieces: contexts, modules, use cases, routes, events and more. newt makes backends, and the pages a context paints on the server (`newt add page`, `newt add region`, `newt add action`, `newt add dialog`, `newt add form`); there is no command for a frontend app, which [may be built](/guides/app/#build-it-with-newts-packages) on `@newt-js/client` and `@newt-js/react`. A context's site's app path serves its pages or an app, one or the other: `newt add page` refuses a context with an app there. You use it every time you add a piece, and it writes the code the way newt's lint expects it.

## How to run it

| Where you are | Command |
|---|---|
| No project yet | `bun create newt <name>` or `bunx @newt-js/cli init <name>` |
| Inside a project, after `bun install` | `bunx newt <command>` |

`bun create newt <name>` runs `newt init <name>` with the same flags. Every project has `@newt-js/cli` as a devDependency, so `bunx newt` runs the version the project installed.

:::caution
Outside a project, use `bunx @newt-js/cli`, not `bunx newt`: the npm package called `newt` is a different one.
:::

When a `newt` from elsewhere runs inside a project that has `node_modules/@newt-js/cli`, it hands the command over to the project's own copy. If that copy cannot run, it prints a warning and runs itself.

These pages write `newt <command>` for short.

## Commands

| Command | What it does |
|---|---|
| [`newt init`](/reference/cli/init/) | Creates a backend, or a monorepo with a first backend |
| [`newt add backend`](/reference/cli/add-backend/) | Adds a backend to a monorepo |
| [`newt add context`](/reference/cli/add-context/) | Adds a context, with its own database and files |
| [`newt add auth`](/reference/cli/add-auth/) | Adds newt's auth, the context of sign-in of `@newt-js/auth` |
| [`newt add module`](/reference/cli/add-module/) | Adds a module: entity, use cases, routes, table, test |
| [`newt add use-case`](/reference/cli/add-use-case/) | Adds a use case to a module |
| [`newt add route`](/reference/cli/add-route/) | Adds a route that calls a use case |
| [`newt add event`](/reference/cli/add-event/) | Adds an event to a module |
| [`newt add worker`](/reference/cli/add-worker/) | Runs a use case when an event happens |
| [`newt add task`](/reference/cli/add-task/) | Runs a use case on a cron |
| [`newt add error`](/reference/cli/add-error/) | Adds an error with its HTTP status |
| [`newt add value-object`](/reference/cli/add-value-object/) | Adds a value object, its error and its test |
| [`newt add service`](/reference/cli/add-service/) | Adds a function that use cases share |
| [`newt add deps`](/reference/cli/add-deps/) | Lets a module use another module of its context, or another context |
| [`newt publish`](/reference/cli/publish/) | Lets other contexts reach a module |
| [`newt add page`](/reference/cli/add-page/) | Adds a page to a context's pages, registered at its path; the first one makes the backend take pages |
| [`newt add region`](/reference/cli/add-region/) | Adds a region to a page, painted again on its own at its GET |
| [`newt add action`](/reference/cli/add-action/) | Adds an action to a page, its POST, which calls one use case |
| [`newt add dialog`](/reference/cli/add-dialog/) | Adds a dialog to a page, and what opens it |
| [`newt add form`](/reference/cli/add-form/) | Adds a form to a page, which sends one of its actions |

### What each command needs first

Each arrow goes from what a command needs to that command. A new module already comes with some use cases (`create`, `get`…) and the event `created`, so `add route` and `add worker` may not need `add use-case` or `add event` first.

```mermaid
flowchart TD
  backend["Backend: init or add backend"] --> context["Context: add context"]
  context --> module["Module: add module"]
  module --> pieces["add error, value-object, service, task"]
  module --> deps["add deps, with a second module"]
  module --> publish["publish"]
  publish --> deps
  module --> useCase["Use case: add use-case"]
  module --> event["Event: add event"]
  useCase --> route["add route"]
  useCase --> worker["add worker"]
  event --> worker
```

## Global flags

| Flag | Where | Meaning |
|---|---|---|
| `-h`, `--help` | anywhere | Prints the help: the general one, the command's after a command, or that of a group after its first word (`newt add --help`) |
| `-v`, `--version` | without a command | Prints the version |
| `--json` | any command | Prints the result as JSON, and never asks questions |
| `--dry-run` | any command | Says what would change, and writes nothing |

- `--json` and `--dry-run` may also come before the command: `newt --json add module tasks/task`.
- Every option is checked: an unknown one, or one given twice, is an error.
- A command that takes no arguments refuses any it is given.

## What a command prints

A command lists each file it touched, then its warnings and its next steps:

```text
  created  src/contexts/chat/chat.context.ts
  created  src/contexts/chat/migrations/.gitkeep
  skipped  src/auth.ts (already exists)
  updated  .env
  updated  .env.example
  updated  src/contexts/contexts.ts

Next steps:
  bun run dev
```

| Status | With `--dry-run` | Meaning |
|---|---|---|
| `created` | `will create` | A new file |
| `updated` | `will update` | A file that changed |
| `removed` | `will remove` | A file taken out |
| `skipped` | `will skip` | Left as it was, with a note why |

With `--dry-run` the list starts with `Dry run: nothing was written.` When there is nothing to change, it prints `Nothing to do.`

## The `--json` output

On success, on stdout:

```json
{
  "dryRun": false,
  "files": [
    { "path": "src/contexts/chat/chat.context.ts", "status": "created" },
    { "path": "src/auth.ts", "status": "skipped", "note": "already exists" }
  ],
  "warnings": [],
  "nextSteps": ["bun run dev"]
}
```

On failure, also on stdout, with exit code 1:

```json
{
  "error": "The backend has no context chat: add it with newt add context chat"
}
```

- Paths are relative to the folder where you run the command.
- `note` is there only when the command has one: `already exists`, `up to date`…
- `newt --json --version` prints `{ "version": "<version>" }`, and `newt --json --help` prints `{ "help": "<text>" }`.

## Exit codes

| Code | Meaning |
|---|---|
| `0` | Done, or help or version printed |
| `1` | Refused or failed: nothing was written |

Without `--json`, a failure's message goes to stderr.

## Rules every command follows

- **All or nothing.** A command prepares every change in memory first. If one cannot be made, or would leave a file with syntax errors, it writes nothing and says why.
- **Never overwrites.** A file that is already there is skipped (`already exists`). A variable already in `.env` keeps its value. Running a command twice changes nothing the second time.
- **Questions only in a terminal.** Only `newt init` without a name asks questions (the name, a backend or a monorepo, and a monorepo's first backend), and only in an interactive terminal without `--json`.
- **Finds the backend.** Commands work on the backend you are in. At a monorepo's root with one backend, they use it; with several, add `--backend <folder>`.

A backend is a folder whose `package.json` depends on `@newt-js/core` and that has `src/contexts/contexts.ts`. When none is found, the command stops and says so:

- `This is not a newt backend` — no backend here or in a parent folder; make one with `newt init`.
- `This monorepo has no newt backend` — add one with `newt add backend`.
- `Which backend?` — the monorepo has several; add `--backend`.
- `<folder> is not a newt backend` — the folder given to `--backend` is not one.
- `package.json is not JSON` — fix it and run the command again.

:::tip
Run any command with `--dry-run` first to see which files it would touch.
:::
