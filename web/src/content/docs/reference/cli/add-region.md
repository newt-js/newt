---
title: newt add region
description: Adds a region to a page, a folder of its own, registered at its GET; painted with it and again on its own as its signals change or its events happen.
sidebar:
  order: 16
---

`newt add region` adds a region to a page: a part of it painted again on its own, at its GET, as its signals change or as its context publishes the events it names. It is a folder of its own, inside what paints it, and its GET is registered on its page's routes. The page must be there first, made with [`newt add page`](/reference/cli/add-page/).

## Usage

```sh
newt add region <context>/<page>/…/<region> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/page/…/region` | The page, the folders of what paints it, and the region's name, in kebab-case, as in `sales/orders/order-rows` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--path <path>` | `/<region>` | Its GET, under its page's path, as in `/rows`; `/` for the page's own |
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

```sh
newt add region sales/orders/order-rows --path /rows
```

```text
  created  src/contexts/sales/pages/orders/order-rows/order-rows.region.tsx
  updated  src/contexts/sales/pages/orders/orders.page.routes.ts

Next steps:
  its signals, a schema: what the page sends it, bound with field(OrderRowsRegion, '…')
  what it reads, from a module its render takes: { modules: { … } }: RegionProps<{ … }>; it changes nothing
  the events that have it painted again, in on: ['<module>.*']
  put it in what paints it, <OrderRowsRegion />, and test it with pagesTester's region(OrderRowsRegion, { … })
```

```tsx title="src/contexts/sales/pages/orders/order-rows/order-rows.region.tsx"
export const OrderRowsRegion = region('order-rows', {
  on: [],
  signals: z.object({}),
  render: () => (
    <Stack>
      <Text tone="muted">order rows</Text>
    </Stack>
  ),
})
```

Its page's routes register it: `page.get('/rows', OrderRowsRegion)`. A region painted that no page's routes register is an error that says where to register it.
