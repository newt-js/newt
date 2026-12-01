---
title: newt add route
description: Adds an HTTP route to a module that calls one of its use cases.
sidebar:
  order: 6
---

`newt add route` adds a URL that runs a use case, such as `POST /work/api/notes/:id/archive`. It writes the route and its tests.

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

- The default path is `/<plural>/:id/<use-case>`, as in `/notes/:id/archive`.
- `--method` is not case sensitive.

## Path rules

- Starts with `/` and has only letters, digits and `/ : _ -`.
- Does not start with `/api/` nor `/<context>/`: every route of the context is under `/<context>/api` already. A path that starts with the module's own plural is let be: `tasks/task` answers at `/tasks/api/tasks/:id/complete`.
- Is not `/files` or under it: that is where the context's files are served.
- No empty segments (no `//`, no trailing `/`), and each `:param` once.
- No other route of the backend has the same method and path.

## What it writes

```sh
newt add route work/note archive
```

```text
  updated  src/contexts/work/modules/note/note.routes.ts
  updated  src/contexts/work/modules/note/note.module.test.ts

Next steps:
  bun test src/contexts/work/modules/note
```

```ts title="src/contexts/work/modules/note/note.routes.ts"
  router.post('/notes/:id/archive', async request => {
    const id = NoteId.from(request.params.id)
    return Response.json(await notes.archive({ id }))
  })
```

How the route calls the use case:

| The use case | The route |
|---|---|
| Takes an input, path has `:id` | Passes `{ id }` from the path |
| Takes the entity's id itself (`get(id: string)`), path has `:id` | Passes the id from the path |
| Takes an input, no `:id` | Passes the request body |
| Takes no input | Calls it with nothing |
| Returns nothing | Answers `204` with no body |

The tests call the route as a signed-in user, and check that it answers 401 to someone who is not. Running the command again for the same route changes nothing.

## Under another module's path

When the module's entities live under another module's, as notes under a workspace, give a `--path` that starts with that module's path and param:

```sh
newt add deps work/note workspace
newt add route work/note archive --path /workspaces/:workspaceId/notes/:id/archive
```

```text
  updated  src/contexts/work/modules/note/note.routes.ts

Warnings:
  POST /workspaces/:workspaceId/notes/:id/archive is under workspace, so newt wrote no test for it: write one in note.module.test.ts

Next steps:
  bun test src/contexts/work/modules/note
```

```ts title="src/contexts/work/modules/note/note.routes.ts"
  deps.workspace.routes.one.post('/notes/:id/archive', async request => {
    const id = NoteId.from(request.params.id)
    return Response.json(await notes.archive({ id }))
  })
```

- newt sees the path is under `workspace` because its first segment is another module's plural, followed by a param.
- The route hangs from `deps.workspace.routes.one`, the group `/workspaces/:workspaceId` that the workspace's routes return, with the rest of the path. `request.params.workspaceId` is typed there.
- The routes `newt add module` wrote stay on `router`: move them to the group by hand if they belong under it, and keep `router` in the head of the routes function, where newt's commands find it.
- The module must use the other one first: [`newt add deps`](/reference/cli/add-deps/) gives it.
- `:workspaceId` is the group's, so newt does not warn that the use case does not get it.

## Warnings

- A route that passes the body gets no test: newt cannot tell what body to send. Write one in `<module>.module.test.ts`.
- A route under another module's path gets no test either. Write one in `<module>.module.test.ts`.
- A `:param` the use case does not get is reported: read it in `<module>.routes.ts` as `request.params.<param>`.

## Next steps

- `bun test src/contexts/<context>/modules/<module>`

## Errors

- **Missing arguments**: `newt add route takes the module and the use case it calls`.
- **A use case the module does not have**: refused; add it with [`newt add use-case`](/reference/cli/add-use-case/).
- **A use case with more than one input**: refused; write its route by hand.
- **A `get` or `delete` for a use case with an input, without `:id`**: refused; add `:id` or use `post`, `put` or `patch`.
- **A bad method or path**: refused, saying which rule.
- **A method and path already taken**: refused, naming the file that has it.
- **A path under a module it does not use**: `'/workspaces/:workspaceId/notes/:id/archive' is under workspace, and note does not use it: let it with newt add deps work/note workspace, and newt hangs the route from its group`.
- **The other module's own path**: `'/workspaces/:workspaceId' is workspace's own path: give the route a path under it, as /workspaces/:workspaceId/notes`.

See [HTTP and routes](/concepts/http/) and [HTTP API](/reference/http/).
