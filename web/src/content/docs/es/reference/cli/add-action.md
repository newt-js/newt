---
title: newt add action
description: Añade una acción a una página, que envía un formulario o un botón, y que llama a un caso de uso de un módulo.
sidebar:
  order: 17
---

`newt add action` añade lo que una página cambia: una acción que envía un formulario o un botón, y que llama a un caso de uso de un módulo de su contexto con lo que se le envía. La página tiene que existir antes, hecha con [`newt add page`](/es/reference/cli/add-page/).

## Uso

```sh
newt add action <contexto>/<ruta> <acción> --calls <módulo>.<caso-de-uso> [opciones]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `contexto/ruta` | Una página, como `sales/orders` |
| `acción` | El nombre de la acción, en kebab-case, como `create-order` |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--calls <módulo>.<caso-de-uso>` | obligatoria | El caso de uso al que llama, como `order.create` |
| `--backend <carpeta>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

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

Lo que envía al caso de uso:

| El caso de uso recibe | El esquema de la acción |
|---|---|
| Un input del contrato de su módulo | Ese input, tal como lo valida el contrato |
| Un string, un número o un booleano | Un objeto con ese valor, por su nombre |
| Nada | Un objeto vacío |
| Cualquier otra cosa | Se niega, y no escribe nada |
