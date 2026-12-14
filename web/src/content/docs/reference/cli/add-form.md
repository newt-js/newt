---
title: newt add form
description: Adds a form to a page, a folder of its own, which sends an action beside it or in a folder above it.
sidebar:
  order: 19
---

`newt add form` adds a form to a page: a folder of its own, inside what paints it, which sends an action, beside it or in a folder above it. The action must be there first, made with [`newt add action`](/reference/cli/add-action/).

## Usage

```sh
newt add form <context>/<page>/…/<form> --action <action> [options]
```

## Arguments

| Argument | Meaning |
|---|---|
| `context/page/…/form` | The page, the folders of what paints it, and the form's name, in kebab-case, as in `sales/orders/create-order/order-fields` |

## Options

| Option | Default | Meaning |
|---|---|---|
| `--action <action>` | required | The action it sends, in its folder or in one above it, as in `create-order` |
| `--backend <folder>` | the one you are in | The backend, in a monorepo with several |

It also takes the [global flags](/reference/cli/overview/#global-flags).

## What it writes

```sh
newt add form sales/orders/create-order/order-fields --action create-order
```

```text
  created  src/contexts/sales/pages/orders/create-order/order-fields/order-fields.form.tsx

Next steps:
  its fields, each bound to what CreateOrderAction takes, <Field label="…" bind={field(CreateOrderAction, '…')} />, and its initial values
  put it in what paints it, <OrderFieldsForm />; in a dialog, its done closes it
```

```tsx title="src/contexts/sales/pages/orders/create-order/order-fields/order-fields.form.tsx"
export function OrderFieldsForm() {
  return (
    <Form action={CreateOrderAction} initial={{}}>
      <Stack>
        <Inline justify="end">
          <Button type="submit">Create order</Button>
        </Inline>
      </Stack>
    </Form>
  )
}
```
