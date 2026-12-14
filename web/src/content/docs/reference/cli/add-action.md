---
title: newt add action
description: Adds an action to a page, beside what sends it, registered at its POST, which calls one use case of a module.
sidebar:
  order: 17
---

`newt add action` adds what a page changes: an action a form or a button sends, which calls one use case of a module of its context, with what it is sent and its path's params. It goes beside what sends it, and its POST is registered on its page's routes. The page must be there first, made with [`newt add page`](/reference/cli/add-page/).

## Usage

```sh
newt add action <context>/<page>/…/<action> --calls <module>.<use-case> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/page/…/action` | The page, the folders of what sends it, and the action's name, in kebab-case: `sales/order/archive-order` goes beside the page, `sales/orders/create-order/create-order` in the folder of the dialog that sends it |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--calls <module>.<use-case>` | required | The use case it calls, as in `order.create` |
| `--path <path>` | `/<action>` | Its POST, under its page's path, as in `/archive`; `/` for the page's own |
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

```sh
newt add action sales/orders/create-order/create-order --calls order.create --path /create
```

```text
  created  src/contexts/sales/pages/orders/create-order/create-order.action.ts
  updated  src/contexts/sales/pages/orders/orders.page.routes.ts

Next steps:
  send it from a form, newt add form sales/orders/create-order/<form> --action create-order, or a button, on('click', post(CreateOrderAction, { input: { … } }))
  its path's params, as :id in its page's, reach its input by their names: its schema takes them
  test it with pagesTester's action(CreateOrderAction, { … }): its errors by field, and what it repainted
```

```ts title="src/contexts/sales/pages/orders/create-order/create-order.action.ts"
export const CreateOrderAction = action('create-order', {
  input: OrderCreateInput,
  run: (input, { modules: { order } }: ActionProps<{ order: Order_Module }>) => order.create(input),
})
```

Its name is its file's: its form's id and its signals' name, `$createOrder`, one action's in its context. Its page's routes register it, `page.post('/create', CreateOrderAction)`, and `post(CreateOrderAction)` asks for it there, its params filled from the page it is sent from, or from `params`.

What it sends the use case:

| The use case takes | The action's schema |
|---|---|
| An input of its module's contract | That input, as the contract parses it |
| One string, number or boolean | An object with that value, by its name |
| Nothing | An empty object |
| Anything else | It refuses, and writes nothing |
