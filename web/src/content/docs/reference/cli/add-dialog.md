---
title: newt add dialog
description: "Adds a dialog to a page, a folder of its own: the kit's Dialog, and the handle that opens it."
sidebar:
  order: 18
---

`newt add dialog` adds a dialog to a page: a folder of its own, inside what opens it, with the kit's `Dialog` and the handle that opens it, by a signal of its own. The page must be there first, made with [`newt add page`](/reference/cli/add-page/).

## Usage

```sh
newt add dialog <context>/<page>/…/<dialog> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/page/…/dialog` | The page, the folders of what opens it, and the dialog's name, in kebab-case, as in `sales/orders/create-order` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

```sh
newt add dialog sales/orders/create-order
```

```text
  created  src/contexts/sales/pages/orders/create-order/create-order.dialog.tsx

Next steps:
  put it in what opens it, <CreateOrderDialog />, and open it with a button's on('click', createOrderDialog.open)
  what it sends, an action beside it, newt add action sales/orders/create-order/<action> --calls <module>.<useCase>, and its form, newt add form sales/orders/create-order/<form> --action <action>
```

```tsx title="src/contexts/sales/pages/orders/create-order/create-order.dialog.tsx"
export const createOrderDialog = dialog('createOrderDialog')

export function CreateOrderDialog() {
  return (
    <Dialog of={createOrderDialog} title="Create order" closeLabel="Close">
      <Text tone="muted">create order</Text>
    </Dialog>
  )
}
```
