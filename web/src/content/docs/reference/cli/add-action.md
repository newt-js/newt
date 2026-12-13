---
title: newt add action
description: Adds an action to a page, which a form or a button sends, and which calls one use case of a module.
sidebar:
  order: 17
---

`newt add action` adds what a page changes: an action a form or a button sends, which calls one use case of a module of its context, with what it is sent. The page must be there first, made with [`newt add page`](/reference/cli/add-page/).

## Usage

```sh
newt add action <context>/<path> <action> --calls <module>.<use-case> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/path` | A page, as in `sales/orders` |
| `action` | The action's name, in kebab-case, as in `create-order` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--calls <module>.<use-case>` | required | The use case it calls, as in `order.create` |
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

```sh
newt add action sales/orders create-order --calls order.create
```

```text
  created  src/contexts/sales/pages/orders/create-order.action.ts

Next steps:
  send it from a form, <Form action={createOrder} initial={{ … }}>, or a button, on('click', post(createOrder, { input: { … } }))
  test it with pagesTester's action(createOrder, { … }): its errors by field, and what it repainted
```

```ts title="src/contexts/sales/pages/orders/create-order.action.ts"
export const createOrder = action(
  OrderCreateInput,
  (input, { modules: { order } }: ActionProps<{ order: Order_Module }>) => order.create(input),
)
```

What it sends the use case:

| The use case takes | The action's schema |
|---|---|
| An input of its module's contract | That input, as the contract parses it |
| One string, number or boolean | An object with that value, by its name |
| Nothing | An empty object |
| Anything else | It refuses, and writes nothing |
