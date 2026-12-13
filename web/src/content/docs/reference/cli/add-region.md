---
title: newt add region
description: Adds a region to a page, painted with it and again on its own as its signals change or its events happen.
sidebar:
  order: 16
---

`newt add region` adds a region to a page: a part of it painted again on its own, as its signals change or as its context publishes the events it names. The page must be there first, made with [`newt add page`](/reference/cli/add-page/).

## Usage

```sh
newt add region <context>/<path> <region> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/path` | A page, as in `sales/orders` |
| `region` | The region's name, in kebab-case, as in `order-rows` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

```sh
newt add region sales/orders order-rows
```

```text
  created  src/contexts/sales/pages/orders/order-rows.region.tsx

Next steps:
  its signals, a schema: what the page sends it, bound with field(OrderRows, '…')
  what it reads, from a module its render takes: { modules: { … } }: RegionProps<{ … }>; it changes nothing
  the events that have it painted again, in on: ['<module>.*']
  put it in its page, <OrderRows />, and test it with pagesTester's region(OrderRows, { … })
```

```tsx title="src/contexts/sales/pages/orders/order-rows.region.tsx"
/** @jsxImportSource @newt-js/html */
export const OrderRows = region('order-rows', {
  on: [],
  signals: z.object({}),
  render: () => (
    <Stack>
      <Text tone="muted">order rows</Text>
    </Stack>
  ),
})
```
