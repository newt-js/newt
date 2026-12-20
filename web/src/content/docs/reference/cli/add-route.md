---
title: newt add route
description: Adds an HTTP endpoint to a module that calls one of its use cases.
sidebar:
  order: 6
---

`newt add route` adds a URL that runs a use case, such as `POST /work/api/notes/:noteId/archive`. It writes the endpoint, in `<module>.api.ts`, and its tests.

## Usage

```sh
newt add route <context>/<module> <use-case> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/module` | A module of the backend, as in `work/note` |
| `use-case` | A use case of that module, as in `archive` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--method <method>` | `post` | `get`, `post`, `put`, `patch` or `delete` |
| `--path <path>` | see the list | The path under `/<context>/api` |
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

- The default path is `/<plural>/:<module>Id/<use-case>`, as in `/notes/:noteId/archive`.
- `--method` is not case sensitive.

## Path rules

- Starts with `/` and has only letters, digits and `/ : _ -`.
- Does not start with `/api/` nor `/<context>/`: every endpoint of the context is under `/<context>/api` already. A path that starts with the module's own plural is let be: `tasks/task` answers at `/tasks/api/tasks/:taskId/complete`.
- Is not `/files` or under it: that is where the context's files are served.
- No empty segments (no `//`, no trailing `/`), and each `:param` once.
- No other endpoint of the backend has the same method and path.

## What it writes

```sh
newt add route work/note archive
```

```text
  updated  src/contexts/work/modules/note/note.api.ts
  updated  src/contexts/work/modules/note/note.module.test.ts

Next steps:
  bun test src/contexts/work/modules/note
```

```ts title="src/contexts/work/modules/note/note.api.ts"
    endpoints: [
      endpoint.post('/notes/:noteId/archive', {
        handler: ({ params }) => notes.archive({ id: params.noteId }),
      }),
```

It goes first among the module's `endpoints`, which the context's API already mounts.

How the endpoint calls the use case:

| The use case | The endpoint |
|---|---|
| Takes an input, path has `:<module>Id` | Passes `{ id: params.<module>Id }` |
| Takes the entity's id itself (`get(id: string)`), path has `:<module>Id` | Passes `params.<module>Id` |
| Takes an input, no `:<module>Id` | Takes `body: <UseCase>Input`, the use case's input schema, and passes the body it parses |
| Takes no input | Calls it with nothing |
| Returns nothing | Answers `204` with no body |

The tests call the endpoint as a signed-in user, and check that it answers 401 to someone who is not. Running the command again for the same endpoint changes nothing.

## Under another module's path

When the module's entities live under another module's, as notes under a workspace, give a `--path` that starts with that module's path and param:

```sh
newt add deps work/note workspace
newt add route work/note archive --path /workspaces/:workspaceId/notes/:noteId/archive
```

```text
  updated  src/contexts/work/modules/note/note.api.ts

Warnings:
  POST /workspaces/:workspaceId/notes/:noteId/archive is under workspace, so newt wrote no test for it: write one in note.module.test.ts

Next steps:
  bun test src/contexts/work/modules/note
```

```ts title="src/contexts/work/modules/note/note.api.ts"
      deps.workspace.api.item.post('/notes/:noteId/archive', {
        handler: ({ params }) => notes.archive({ id: params.noteId }),
      }),
```

- newt sees the path is under `workspace` because its first segment is another module's plural, followed by a param.
- The endpoint is written on `deps.workspace.api.item`, the group `/workspaces/:workspaceId` that the workspace's api offers, with the rest of the path. `params.workspaceId` is typed there.
- The endpoints `newt add module` wrote stay at the API's root, on `endpoint`: move them to the group by hand if they belong under it, `collection` and `item` included.
- The module must use the other one first: [`newt add deps`](/reference/cli/add-deps/) gives it.
- The other module's id is named as its group names it, `:workspaceId`: `/workspaces/:id/notes` is refused.
- `:workspaceId` is the group's, so newt does not warn that the use case does not get it.

## Warnings

- An endpoint that takes a body gets no test: newt cannot tell what body to send. Write one in `<module>.module.test.ts`.
- An endpoint under another module's path gets no test either. Write one in `<module>.module.test.ts`.
- A `:param` the use case does not get is reported: read it in `<module>.api.ts` as `params.<param>`.

## Next steps

- `bun test src/contexts/<context>/modules/<module>`

## Errors

- **Missing arguments**: `newt add route takes the module and the use case it calls`.
- **A use case the module does not have**: refused; add it with [`newt add use-case`](/reference/cli/add-use-case/).
- **A use case with more than one input**: refused; write its endpoint by hand in `<module>.api.ts`.
- **An input that is not a schema of the module's contract**, with no `:<module>Id`: refused; put `:<module>Id` in `--path`, or write the endpoint by hand with its body's schema.
- **A `get` or `delete` for a use case with an input, without `:<module>Id`**: refused; add `:<module>Id` or use `post`, `put` or `patch`.
- **A bad method or path**: refused, saying which rule.
- **A method and path already taken**: refused, naming the file that has it.
- **A path under a module it does not use**: `'/workspaces/:workspaceId/notes/:noteId/archive' is under workspace, and note does not use it: let it with newt add deps work/note workspace, and newt writes the endpoint on its group`.
- **The other module's id named otherwise**: `'/workspaces/:id/notes' names workspace's id :id, and its group names it :workspaceId: give --path /workspaces/:workspaceId/notes`.
- **The other module's own path**: `'/workspaces/:workspaceId' is workspace's own path: give the route a path under it, as /workspaces/:workspaceId/notes`.

See [HTTP and endpoints](/concepts/http/) and [HTTP API](/reference/http/).
