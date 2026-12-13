---
title: newt add action
description: Añade una acción a una página, junto a lo que la envía, registrada en su POST, que llama a un caso de uso de un módulo.
sidebar:
  order: 17
---

`newt add action` añade lo que una página cambia: una acción que envía un formulario o un botón, y que llama a un caso de uso de un módulo de su contexto con lo que se le envía y los parámetros de su camino. Va junto a lo que la envía, y su POST se registra en las rutas de su página. La página tiene que existir antes, hecha con [`newt add page`](/es/reference/cli/add-page/).

## Uso

```sh
newt add action <contexto>/<página>/…/<acción> --calls <módulo>.<caso-de-uso> [opciones]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `contexto/página/…/acción` | La página, las carpetas de lo que la envía, y el nombre de la acción, en kebab-case: `sales/order/archive-order` va junto a la página, `sales/orders/create-order/create-order` en la carpeta del diálogo que la envía |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--calls <módulo>.<caso-de-uso>` | obligatoria | El caso de uso al que llama, como `order.create` |
| `--path <camino>` | `/<acción>` | Su POST, bajo el camino de su página, como `/archive`; `/` para el de la página |
| `--backend <carpeta>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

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

Su nombre es el de su fichero: el id de su formulario y el nombre de sus señales, `$createOrder`, de una sola acción en su contexto. Las rutas de su página la registran, `page.post('/create', CreateOrderAction)`, y `post(CreateOrderAction)` la pide ahí, con sus parámetros sacados de la página desde la que se envía, o de `params`.

Qué le envía al caso de uso:

| El caso de uso recibe | El esquema de la acción |
|---|---|
| Una entrada del contrato de su módulo | Esa entrada, tal como la parsea el contrato |
| Un string, un número o un booleano | Un objeto con ese valor, por su nombre |
| Nada | Un objeto vacío |
| Cualquier otra cosa | Se niega, y no escribe nada |
