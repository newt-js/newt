---
title: newt add form
description: Añade un formulario a una página, una carpeta propia, que envía una acción que está junto a él o en una carpeta por encima.
sidebar:
  order: 19
---

`newt add form` añade un formulario a una página: una carpeta propia, dentro de lo que lo pinta, que envía una acción que está junto a él o en una carpeta por encima. La acción tiene que existir antes, hecha con [`newt add action`](/es/reference/cli/add-action/).

## Uso

```sh
newt add form <contexto>/<página>/…/<formulario> --action <acción> [opciones]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `contexto/página/…/formulario` | La página, las carpetas de lo que lo pinta, y el nombre del formulario, en kebab-case, como `sales/orders/create-order/order-fields` |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--action <acción>` | obligatoria | La acción que envía, en su carpeta o en una por encima, como `create-order` |
| `--backend <carpeta>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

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
