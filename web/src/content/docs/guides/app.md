---
title: Serving an app
description: Serve a context's web app, built with any tool, from the same backend and origin as its API.
sidebar:
  order: 5
---

newt is a backend: it writes no frontend app. If your screens are mostly data and forms, [pages the backend paints](/guides/pages/) need no app at all. A context's screens are an app or pages its backend paints (`newt add page`), and its site's app path serves one of them: a context with an app there has no pages, and `newt add page` refuses it. An app at a path of its own, such as `/spa`, sits beside its pages. You build a context's app with whatever you like, Vite, Bun or anything else, and newt serves it next to the context's API, at the same origin. For a React app, newt offers what it thinks with, `@newt-js/client` and `@newt-js/react`, and the lint rules that keep it in shape: see [Build it with newt's packages](#build-it-with-newts-packages). Its components are yours to choose.

The app is either the folder it was built into, or, while you develop, the address of its dev server.

## Give it to the context

The context gives its apps to its base, in `apps` in `ContextBase.open`, next to its site: each at a `path` under its site's app path, `/` for that path itself. `runContexts` reads them from there, `base.apps`, and serves them:

```ts title="src/contexts/tasks/tasks.context.ts"
import { join } from 'node:path'

  static async open(
    platform: Platform,
    place: DataPlace,
  ): Promise<Tasks_Context> {
    const site = siteOf('tasks')
    const base = await ContextBase.open({
      name: 'tasks',
      platform,
      place,
      site,
      apps: [{ path: '/', app: Bun.env.TASKS_DEV_SERVER ?? join(import.meta.dir, '../../../web/dist') }],
      database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
      storage: localFiles(),
    })
    // …
    return context
  }
```

- A folder is served as it is. Build the app for its path, such as `vite build --base=/tasks/`, or its assets answer 404.
- An `http://` or `https://` address is a dev server: newt forwards each request under the app's path to it.

The folder cannot be one that holds the backend, since everything in it would be served, `.env` included.

An app at a path of its own, `{ path: '/spa', app }`, answers at `/tasks/spa/`, and its pages are told so; `/tasks/spa` without its `/` gets a 301 to it, so relative links in its page work. A path is `/` or segments of letters, digits and `- _ ~ . @ + ( ) ! $ & ' , ; =`, never `.` or `..`, nor anything to encode, `:` or `*`: anything else throws as it starts. Under an app or files, a method other than `GET` or `HEAD` is a 404. A route of the pages still answers first: pages at the root with `/:slug` take `/tasks/spa` itself, never what is under it. Two things at one path of one host, apps, files, pages or APIs, of one context or of two, throw before anything starts; one under another is fine, as the longer path answers first.

### Files as they are

Files with no app around them, such as a documentation site already built, go in `files`, each at its path as well:

```ts
files: [{ path: '/docs', folder: join(import.meta.dir, '../../../docs/dist') }],
```

A file that exists is served as it is, with the same headers as an app's; a path that ends in `/` gets its folder's `index.html`, and a folder asked for without its `/` a 301 to it. Dotfiles are never served, but those in a `.well-known/` at the folder's root. Anything else is a 404, never a page. Files at the site's app path leave no room for pages either.

## How it is served

The app answers at its site's app path, `/tasks` by default, and the API at `/tasks/api`. See [Deploying](/guides/deploy/) to give a context a host of its own.

- Files that exist are served as they are. Any other path under `/tasks`, such as `/tasks/board/12`, gets `index.html`, so your app can have its own client-side routes.
- Until the folder has an `index.html`, `/tasks` answers 503. Dotfiles are never served.
- `/tasks/api/…` stays the context's API, and `/tasks/health-check` its health: a path there that no route takes is a 404, never the page.
- Every file is sent with `Cache-Control: no-cache` and an `ETag`: the browser asks again each time, and gets a `304` while the file has not changed.
- The HTML pages of a built folder get a Content-Security-Policy and `X-Frame-Options: DENY`. Change the policy with the server's `csp` option: see [Frontends](/reference/http/#frontends).
- Its HTML pages, from a folder or a dev server, say where the app is and where its API is, in `<meta name="newt:app">` and `<meta name="newt:api">`. Read them in the app instead of writing the paths by hand.

## While you develop

Run your app's dev server, and give its address as the app:

```sh
TASKS_DEV_SERVER=http://localhost:5173 bun run dev
```

The page is still opened at the backend, http://localhost:3000/tasks, so the app and the API share the origin. Start the dev server with the same base, such as `vite --base=/tasks/`.

:::tip
An app built into a folder reloads too: with the server's `development` on, its pages listen for a new build and reload when its `index.html` changes. Rebuild on every change, such as `bun build ./app/index.html --outdir dist --watch`.
:::

:::note
Hot reloading talks to the dev server over a WebSocket, which newt does not forward. Point it at the dev server itself, such as Vite's `server.hmr.clientPort: 5173`.
:::

## Call the API

The page and the API share the origin, so call the API by its path:

```ts
const api = document.querySelector('meta[name="newt:api"]')?.getAttribute('content') ?? '/tasks/api'
const page = await fetch(`${api}/tasks`).then(response => response.json())
```

- The browser sends the backend's cookies with these requests, so a session cookie signs them in. See [authentication](/guides/authentication/).
- A `POST`, `PUT`, `PATCH` or `DELETE` from the page passes the cross-origin check, because it comes from the backend's own origin.
- Import the types of the context's contracts with `import type`, so the app never copies a DTO by hand, and never imports server code.

:::tip
Read the `code` of an error answer, such as `task.not_found`, to decide what the page shows. See [errors](/concepts/errors/).
:::

## Build it with newt's packages

For a React app, newt brings no components, but it brings the rest: install `@newt-js/client`, `@newt-js/react` and `react-router` beside the components you choose (shadcn, Reshaped or any other). For an Angular app, newt brings its components: see [Angular components](/guides/ui/).

- `@newt-js/client`, with no UI framework: a service's state in signals (`Store`), services built with `inject`, API clients that extend `Requester` (JSON, query params, an `ApiError` with each field's issues), `ListStore` for lists paged by cursor, `FormStore` for forms checked with any Standard Schema, the `EventBus`, and `siteOfPage()`, which reads the `newt:app` and `newt:api` meta tags.
- `@newt-js/react`: `useValue` reads a signal and repaints only when it changes; `Provide` and `useService` give each part of the screen its own services; `Router`, `useQueryParam` and `Guard` keep what a person looks at in the address; `useFormField` ties a control to its field.

```ts title="src/contexts/tasks/app/features/tasks/tasks.api.ts"
export class TasksApi extends Requester {

  protected readonly path = '/tasks'

  list(params: { status?: string | undefined, cursor?: string | undefined }) {
    return this.get<Page<TaskDTO>>('', params)
  }

}
```

With `contexts`, [newt's lint](/reference/lint/#a-contexts-app) checks every app under `<context>/app/`: each thing in its place, only types from the server, signals read with `useValue`, small pieces, and no styles outside the app's own `components/ui/`. `newt init` writes the guide that explains it, `docs/newt/front.md`.
