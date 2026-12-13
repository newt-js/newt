---
title: newt add dialog
description: "Añade un diálogo a una página, una carpeta propia: el Dialog del kit, y lo que lo abre."
sidebar:
  order: 18
---

`newt add dialog` añade un diálogo a una página: una carpeta propia, dentro de lo que lo abre, con el `Dialog` del kit y lo que lo abre, por una señal propia. La página tiene que existir antes, hecha con [`newt add page`](/es/reference/cli/add-page/).

## Uso

```sh
newt add dialog <contexto>/<página>/…/<diálogo> [opciones]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `contexto/página/…/diálogo` | La página, las carpetas de lo que lo abre, y el nombre del diálogo, en kebab-case, como `sales/orders/create-order` |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--backend <carpeta>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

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
