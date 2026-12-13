---
title: newt add page
description: Adds a page to a context's pages, painted on the server and composed of the kit; the first one makes the backend take pages.
sidebar:
  order: 15
---

`newt add page` adds a page a context paints on the server, at the path its folders say: `sales/orders/[id]` is `/sales/orders/:id`. A context's site's app path serves its pages, or an app or files, never two: on a context whose open gives `ContextBase.open` an app or files at `/` in `apps` or `files`, or ones it cannot read where, it refuses. An app at a path of its own, `{ path: '/spa', app }`, is fine. How pages are written is in the backend's `docs/newt/pages.md`.

## Usage

```sh
newt add page <context>/<path> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/path` | A context, and the page's folders under its `pages/`, as in `sales/orders` or `sales/orders/[id]`; the context alone is its first page, at its root |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--title <title>` | its folder's words | Its title, as its card says it |
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

The first page of a backend makes it take pages, and of a context wires them; the next ones write their page alone:

```sh
newt add page sales/orders
```

```text
  updated  package.json
  updated  tsconfig.json
  created  src/contexts/sales/pages/layout.tsx
  created  src/contexts/sales/pages/orders/page.tsx
  updated  src/contexts/sales/sales.context.ts

Next steps:
  bun install: the kit and the JSX its pages are written in
  compose it of the kit's components: @newt-js/ui-basecoat, never HTML nor styles of its own
  what it shows that changes on its own, newt add region; what it changes, newt add action
  link to it with its path as a string under its site's app path, which newt cannot read here (siteOf's is /sales unless SALES_HOST or SALES_APP say otherwise): `/orders`
```

- `package.json` takes `@newt-js/ui-basecoat` and `@newt-js/html`, at the spec it gives `@newt-js/core`.
- `tsconfig.json` compiles JSX as `react-jsx` if it says no JSX, and takes `.tsx` if its own `include` does not. It never changes the backend's `jsxImportSource`: each `.tsx` of pages starts with `/** @jsxImportSource @newt-js/html */`, so a React app of another context stays as it is.
- `pages/layout.tsx`, the frame of every page, if the context has none: a `<Document>` titled with the context's words.
- The context's open gives its base its pages, before it returns the context:

```ts title="src/contexts/sales/sales.context.ts"
const PAGES_FOLDER = join(import.meta.dir, 'pages')
// …
    context.base.pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
    return context
```

- No file of paths is written: a link to the page is a string, its whole path with its site's app path in it. Next steps prints it whole when the context's open writes its site as it is, `site: { app: '/sales', … }`: `` `/sales/orders/${id}` `` for `orders/[id]`. A site made by `siteOf`, as here, is at `/<context>` unless `<CONTEXT>_HOST` or `<CONTEXT>_APP` say otherwise, and its links move with it: `/sales/orders` as `.env` leaves it. A param that is not an id newt makes, as a slug, goes through `encodeURIComponent`.
- A backend with a `pages.gen.ts` from before deletes it, and writes each `href(…)` as its string: `href('/orders/:id', { id })` is `` `/sales/orders/${id}` ``.

Running it again for the same page changes nothing.
