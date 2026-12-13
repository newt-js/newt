---
title: newt add region
description: Añade una región a una página, una carpeta propia, registrada en su GET; pintada con ella y de nuevo sola cuando cambian sus señales o pasan sus eventos.
sidebar:
  order: 16
---

`newt add region` añade una región a una página: una parte de ella que se vuelve a pintar sola, en su GET, cuando cambian sus señales o cuando su contexto publica los eventos que nombra. Es una carpeta propia, dentro de lo que la pinta, y su GET se registra en las rutas de su página. La página tiene que existir antes, hecha con [`newt add page`](/es/reference/cli/add-page/).

## Uso

```sh
newt add region <contexto>/<página>/…/<región> [opciones]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `contexto/página/…/región` | La página, las carpetas de lo que la pinta, y el nombre de la región, en kebab-case, como `sales/orders/order-rows` |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--path <camino>` | `/<región>` | Su GET, bajo el camino de su página, como `/rows`; `/` para el de la página |
| `--backend <carpeta>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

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

Las rutas de su página la registran: `page.get('/rows', OrderRowsRegion)`. Una región pintada que no registra ninguna ruta de página es un error que dice dónde registrarla.
