---
title: newt add page
description: Adds a page to a context's pages, a folder with its page and its routes, registered at its path; the first one makes the backend take pages.
sidebar:
  order: 15
---

`newt add page` adds a page a context paints on the server: a folder under its `pages/`, with its page and its routes, registered at its path in `<context>.pages.ts`. A context's site's app path serves its pages, or an app or files, never two: on a context whose open gives `ContextBase.open` an app or files at `/` in `apps` or `files`, or ones it cannot read where, it refuses. An app at a path of its own, `{ path: '/spa', app }`, is fine. How pages are written is in the backend's `docs/newt/pages.md`.

## Usage

```sh
newt add page <context>/<page> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/page` | A context, and the page's folder under its `pages/`, in kebab-case, as in `sales/orders` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--path <path>` | `/<page>` | Its path under its pages' prefix, its params as `:name`, as in `/orders/:orderId`; `/` for the root |
| `--title <title>` | its folder's words | Its title, as its card says it |
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

The first page of a backend makes it take pages, and of a context wires them; the next ones write their folder and register it:

```sh
newt add page sales/orders
```

```text
  updated  package.json
  updated  tsconfig.json
  created  src/contexts/sales/pages/orders/orders.page.tsx
  created  src/contexts/sales/pages/orders/orders.page.routes.ts
  created  src/contexts/sales/pages/sales.pages.ts
  updated  src/contexts/sales/sales.context.ts

Next steps:
  bun install: the kit and the JSX its pages are written in
  compose it of the kit's components: @newt-js/ui-basecoat, never HTML nor styles of its own
  what it shows that changes on its own, newt add region sales/orders/<region>; what it changes, newt add action sales/orders/<action> --calls <module>.<useCase>
  who may see it, if not anyone: a guard, its group's middleware, in src/contexts/sales/pages/sales.pages.ts: router.group('/orders', { middleware: guard(…) })
  link to it with its path as a string under its site's app path, which newt cannot read here (siteOf's is /sales unless SALES_HOST or SALES_APP say otherwise): `/orders`
```

- `package.json` takes `@newt-js/ui-basecoat` and `@newt-js/html`, at the spec it gives `@newt-js/core`.
- `tsconfig.json` compiles JSX as `react-jsx` if it says no JSX, and takes `.tsx` if its own `include` does not. It never changes the backend's `jsxImportSource`: each `.tsx` of pages starts with `/** @jsxImportSource @newt-js/html */`, so a React app of another context stays as it is.
- `<page>.page.tsx`, the page: its whole document, its layout too, a `<Document>` with its title, and a card of the kit.

```tsx title="src/contexts/sales/pages/orders/orders.page.tsx"
export const OrdersPage = page(({ stylesheet, datastar, live }) => (
  <Document lang="en" title="Orders" stylesheet={stylesheet} datastar={datastar} live={live}>
    <Page>
      <Card title="Orders">
        <Text tone="muted">Orders</Text>
      </Card>
    </Page>
  </Document>
))
```

- `<page>.page.routes.ts`, its routes: the page, a GET at its group's own path, where `newt add region` and `newt add action` register the rest.

```ts title="src/contexts/sales/pages/orders/orders.page.routes.ts"
export function registerOrdersPage<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', OrdersPage)
}
```

- `<context>.pages.ts`, made by the first page, registers each one as a group of the pages' router, at its path:

```ts title="src/contexts/sales/pages/sales.pages.ts"
export function registerSalesPages(router: HttpRouter): void {
  registerOrdersPage(router.group('/orders'))
  registerOrderPage(router.group('/orders/:orderId'))
}
```

- A page goes behind the guard its context's pages are behind: inside the one group with a middleware that holds every page registered so far, as `app.group('/invoices')` under `const app = router.group('', { middleware: signedIn })`. When newt cannot tell which, it registers it on the router, and warns that it is guarded by none.
- The context's open gives its base its pages, registered, before it returns the context:

```ts title="src/contexts/sales/sales.context.ts"
const PAGES_FOLDER = join(import.meta.dir, 'pages')
// …
    const pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
    registerSalesPages(pages)
    context.base.pages = pages
    return context
```

- No file of paths is written: a link to the page is a string, its whole path with its site's app path in it. Next steps prints it whole when the context's open writes its site as it is, `site: { app: '/sales', … }`: `` `/sales/orders/${orderId}` `` for `--path /orders/:orderId`. A site made by `siteOf`, as here, is at `/<context>` unless `<CONTEXT>_HOST` or `<CONTEXT>_APP` say otherwise, and its links move with it. A param that is not an id newt makes, as a slug, goes through `encodeURIComponent`.

Running it again for the same page changes nothing.
