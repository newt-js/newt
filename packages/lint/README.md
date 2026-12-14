# @newt-js/lint

The lint of an application built with newt: every module made of the same files, reaching
others only through what they offer, and writing only through its repository. It keeps
whoever writes the code, a person or an agent, on the same rails.

This is not the lint of the newt repository itself (`tools/lint`), which only keeps the
framework's own style.

## Use

In the application's `eslint.config.ts`:

```ts
import { newt } from '@newt-js/lint'

export default newt({ root: import.meta.dirname, contexts: { folder: 'src/contexts' } })
```

Run it with Bun, which loads the package's TypeScript as it is:

```sh
bun --bun eslint
```

Options:

| Option | Says |
|---|---|
| `root` | The folder of the config, which globs and folders are read from. ESLint's cwd without it. |
| `files` | The globs of the files it lints. Every `.ts` file by default. |
| `contexts` | `{ folder, uses? }`: the folder of the bounded contexts and, optionally, which ones each one uses. Without `uses`, each context's `<name>.context.ts` says it by what it imports. |

Every rule is an `error`: a warning does not stop an agent.

### A module's API

What a module offers the other modules of its context, and all they reach of it (a module lives in its context, `<context>/modules/<module>/`; another context reaches only the modules it publishes, as `newt/published-modules` says):

- its use cases, called through the dependency `newt add deps` wires (`this.deps.folder.get(…)`);
- its events, subscribed to through that same dependency (`notes.on(folder.events.created, …)`);
- as types alone (`import type`): its module (`Folder_Module`, the type of the dependency), the types of its contract (`FolderDTO`, its inputs, filter and sort, from `folder.contract.ts`, never its `FolderFields`) and its events;
- its errors (`errors/`), as they are, to tell a known error apart with `instanceof`.

Everything else is its own: its fields and contract as values (another module never parses, builds or reads its data with them), entity, value objects, repository, routes, workers and services. An id a module keeps of another's entity is a value object of its own, `attributes/folder-id.ts` made with `uuidFactory('FolderId')`: its brand is the name, so its type is the other module's, and `FolderDTO['id']` fits it.

## Rules

### Modules and contexts

| Rule | Checks |
|---|---|
| `newt/module-files` | A module has only its own files, named after it: `.module`, `.ts` (the entity), `.fields`, `.contract`, `.repository`, `.routes`, `.workers`, `.deps`, `-options`, its tests, and the folders `events/`, `errors/`, `attributes/`, `services/` and `clients/`: what it talks to outside through, a folder each, `clients/git/git-client.ts`, the interface, with an adapter of it in each folder of `adapters/`. |
| `newt/module-entity` | A module keeps one entity, the root of its aggregate: only its `<m>.ts` declares a class that extends `Entity`, and only one, however many base classes of its own it goes through. Another entity is a module of its own, referenced by its id. |
| `newt/module-imports` | A module reaches another of its context only through its API: its use cases, through the dependency `newt add deps` gives it, and, as imports, only the types (`import type`) of its module, its contract (the DTO, inputs, filter and sort) and its events, and its errors. Never its fields or contract as values, entity, value objects, repository, routes, workers or services. A file of the context outside the modules re-exports only that API. The modules of a context never use each other in a cycle, as their `<m>.deps.ts` say. |
| `newt/module-names` | A module is named after its folder, in camelCase (`oauth-signing-key` is `oauthSigningKey`): in `super`, and at the start of its events', schedules' and rate limits' names. |
| `newt/context-imports` | A context imports only the contexts it says it uses, never in a cycle. |
| `newt/published-modules` | Another context is imported only through its class, `<context>.context.ts`, whose public fields are the modules it publishes (`public readonly workspace: Workspace_Module`), and, of a module it publishes, the types of its module, contract and events, and its errors. Never a module it keeps to itself, nor any other file of it. |
| `newt/module-place` | A module lives in its context, `<context>/modules/<module>/`: a file in `features/` or `module/` says where to move it, and a folder of `modules/` with no `<folder>.module.ts` is none. Needs `contexts`. |
| `newt/contract-imports` | A module's fields and contract import only zod, `@newt-js/core` (its root), the module's value objects (`attributes/`), the contract also its own fields, and other modules' DTO types (`import type`, which `newt/module-imports` checks). |

### A context's app

The rules of `<context>/app/` (`.ts` and `.tsx`, with `contexts`): how an app is built is in the guide `docs/newt/front.md` that `newt init` writes. An app is built on `@newt-js/client` and `@newt-js/react`, with the components the project chooses.

| Rule | Checks |
|---|---|
| `newt/app-imports` | A context's app (`<context>/app/`, `.ts` and `.tsx`) imports its own files and, as types alone (`import type`), its context's contracts; never the server's code: no module, repository or other context, and newt, Bun and Node (`bun`, `bun:*`, `node:*`) only as types. |
| `newt/app-files` | Each thing in its place: at the root, `main.tsx`, `app.tsx`, `app.routes.tsx`, `base.ts` and the folders `components/`, `services/`, `guards/`, `pages/` and `features/`. `components/` holds `ui/`, `blocks/` and `layouts/`. In `features/`, `pages/`, `services/` and each of those, a folder per piece, every file and folder in it named after the folder it is in, and every component in a folder of its own, its parts inside it (`clients/clients-list/clients-list.tsx`). `components/ui/` imports none of the others; `blocks/` and `layouts/` import only `ui/`. `pages/` holds no `*.service.ts`, `*.state.ts` nor `*.api.ts`. Only an api file (`*.api.ts`) imports `Requester`, and `main.tsx`, which says where requests go. A feature imports no other feature: they hear each other through events. Outside `features/`, a feature is reached only with `lazy(() => import(…))`, so it is downloaded when opened. |
| `newt/app-size` | A piece that grows is split: a component file in at most 100 lines, its JSX nested 4 deep, a component with 1 `useService` and 3 `useValue`; a service in at most 150 lines, 7 public methods and 3 `inject()`. Blank lines are not counted. |
| `newt/app-styles` | Outside `components/ui/`, no `className`, `class` nor `style` (nor inside an `attributes` handed to a component), no `<style>`, no `cn`, `class-variance-authority`, `tailwind-merge` nor `clsx`, and no stylesheet but the theme `main.tsx` imports: an app composes, never styles. |
| `newt/app-html` | Outside `components/ui/`, no element of the browser's own (`div`, `h1`, `p`…): a box, a heading or a text is one of the components the project chose. |
| `newt/app-signal-reads` | A component reads a signal with `useValue`, never its `.value` while it renders, which would never repaint it. In a handler or an effect `.value` is fine. With types, only a signal's `.value` counts. |
| `newt/app-components` | A component with a look of its own, in `components/ui/` (the last resort, with a person's approval), says in its doc comment, on a line `Why: …`, why nothing of the project's components composes it. |

### Use cases

| Rule | Checks |
|---|---|
| `newt/use-case-public-methods` | Every public method of a module is a use case, marked `@UseCase`. |
| `newt/use-case-params` | A use case's parameters are value objects or types of its contract, and each parameter typed with an input (`z.input<typeof XInput>`) is parsed with that schema. |
| `newt/use-case-reads` | `find`, `get`, `paginate` and `count` read by criteria, `count` as `(criteria)`; `search` reads by text, as `(text, page)`. |
| `newt/use-case-batched` | Another module's use case is called once for a batch, never once per item: never inside a loop or a `map`, `forEach`, `flatMap`, `filter`, `reduce`… |
| `newt/use-case-resolved` | A use case returns the entities its ids reference, as its entity's DTO shows them, never the ids it keeps (`projectId`). |
| `newt/use-case-files` | What a module does with its files is done by `uploadStart`, `uploadConfirm` and `downloadUrl`. |
| `newt/flow-steps` | In a `@Flow()` of a module, `this.deps`, `this.repository` and `this.base` are used only inside a step, which a flow that resumes gives back; each step is named with a string, once, and none is inside another. |

### Entity, repository, routes and reactions

| Rule | Checks |
|---|---|
| `newt/entity-method-params` | An entity's method takes the object it needs, written in place, never a type of the contract (a name ending in `DTO` or `Input`) nor a `…Props` type. |
| `newt/repository-public-methods` | A repository declares no public method of its own: `persist`, `find`, `count`, `paginate` and `purge` are all it has. |
| `newt/route-context` | No route a context's files register, on its router or a group of it, starts with the context: the router already serves them under `/<context>/api`, so `/shop/orders` would answer at `/shop/api/shop/orders`. Paths are read through consts, templates and a group's prefix; one it cannot read is let be. |
| `newt/route-parent` | A route under one thing of another module (`/folders/:id/notes`) hangs from that module's group, `deps.folder.routes.one`, instead of writing its path again. |
| `newt/route-body-unchecked` | A route passes the body to a use case as it came, never asserting its type. |
| `newt/route-public-rate-limit` | A public route that writes (POST, PUT, PATCH, DELETE) takes a `rateLimit`. |
| `newt/reaction-queue` | A reaction's queue names the module that reacts, the use case it calls and the event: `<module>.<use case>_on_<event>`, the event by its whole name (`delivery.prepare_on_order.placed`). |
| `newt/reaction-own-events` | A module never reacts to its own events, with `on` or a handler's `subscribe`: they are for the others. What its own save should also do, it defers in that save as a flow. Its schedules are not its events. |
| `newt/module-transactions` | A module never runs a transaction of its own from its base's `transactions`: it writes through its repository's `persist`. A field of its own named `transactions` is no transaction. |
| `newt/framework-tables` | An application never names a table `newt_…`, to `records('…')` or in SQL. |

### The lint's own discipline

| Rule | Checks |
|---|---|
| `newt/no-disable` | No comment turns off a rule of newt's, or one the preset turns on, for a stretch of code, nor changes it. One line may be let off when the comment names the rule and says why after `--`. The preset's processor keeps even `/* eslint-disable */` from turning this rule off. |

### From other plugins

- `@typescript-eslint/no-floating-promises` and `@typescript-eslint/no-misused-promises`.
- `curly` and `brace-style`: braces always, and every body on lines of its own.
- `reportUnusedDisableDirectives: 'error'`.
