---
title: newt add region
description: Añade una región a una página, pintada con ella y otra vez por sí sola cuando cambian sus señales u ocurren sus eventos.
sidebar:
  order: 16
---

`newt add region` añade una región a una página: una parte de ella que se vuelve a pintar sola, cuando cambian sus señales o cuando su contexto publica los eventos que nombra. La página tiene que existir antes, hecha con [`newt add page`](/es/reference/cli/add-page/).

## Uso

```sh
newt add region <contexto>/<ruta> <región> [opciones]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `contexto/ruta` | Una página, como `sales/orders` |
| `región` | El nombre de la región, en kebab-case, como `order-rows` |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--backend <carpeta>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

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
