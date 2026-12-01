---
title: newt publish
description: Publishes a module of a context, so other contexts that use it reach its use cases and its events.
sidebar:
  order: 14
---

`newt publish` makes a module of a context reachable from other contexts, such as `user` in `auth`. A new module is unpublished: only the modules of its own context can use it. Once published, a module of another context that uses `auth` calls it as `this.deps.auth.user` and subscribes to its events.

## Usage

```sh
newt publish <context>/<module> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/module` | A module of the backend, as in `auth/user` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

```sh
newt publish auth/user
```

```text
  updated  src/contexts/auth/auth.context.ts

Next steps:
  let a module of another context use it: newt add deps <context>/<module> auth, and call this.deps.auth.user
```

```ts title="src/contexts/auth/auth.context.ts"
  public readonly user: User_Module
```

The context keeps each module in a field, `private` until it is published. Running the command again changes nothing (`up to date`).

## Next steps

- Let a module of another context use it: [`newt add deps`](/reference/cli/add-deps/) `<context>/<module> auth`, then call `this.deps.auth.user`.
- Run a use case on one of its events: [`newt add subscription`](/reference/cli/add-subscription/) `<context>/<module> <use-case> --on auth/user/created`.

## Errors

- **Missing or extra arguments**: `newt publish takes the context and the module it publishes, as in newt publish panel/workspace`.
- **A context or module that is not there**: refused, naming the command that adds it.

See [Contexts and modules](/concepts/contexts-and-modules/).
