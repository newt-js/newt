---
title: Entidades
description: La clase que guarda una cosa de tu app, sus reglas y los métodos que la cambian.
sidebar:
  order: 3
---

Una entidad es una cosa que tu app guarda y cambia con el tiempo, como una tarea. Guarda los datos de la tarea, los comprueba con su schema y es el único sitio donde cambian.

Tener cada cambio en una clase significa que una tarea nunca se guarda en un estado que sus reglas prohíben, venga de donde venga el cambio.

## Una entidad

`newt add module tasks/task` escribe esto:

```ts title="src/contexts/tasks/modules/task/task.ts"
import { Entity }           from '@newt-js/core'
import type { EntityInput } from '@newt-js/core'
import type { z }           from 'zod'
// --------------------------------------------------------
import { Task_Created }     from './events/task-created'
import type { TaskDTO }     from './task.contract'
import { TaskFields }       from './task.fields'

export class Task extends Entity<typeof TaskFields> {

  private constructor(input: EntityInput<z.input<typeof TaskFields>>, isNew: boolean) {
    super(TaskFields, input, isNew)
  }

  static fromDTO(dto: TaskDTO & { version: number }): Task {
    return new Task(dto, false)
  }

  static create(props: { name: string }): Task {
    const task = new Task(props, true)
    task.trackEvent(new Task_Created(task.data))
    return task
  }

}
```

Un módulo guarda exactamente una entidad, en `<módulo>.ts`. La regla del lint `module-entity` rechaza una segunda: es un módulo aparte, al que este se refiere por su id.

## Dónde acaba una entidad

Una entidad guarda lo que sus reglas necesitan en el mismo instante, y nada más. En otros sitios se llama *agregado*. Pregúntate por cada cosa que guarda tu app:

| Pregunta | Si es que sí |
|---|---|
| ¿Crece con el uso, sin límite, como las tareas de un proyecto o un historial? | Un módulo aparte, con el id de la otra. |
| ¿Se lista, se busca o se cambia por su cuenta? | Un módulo aparte. |
| ¿Una regla tiene que verlas todas en cada cambio, y son pocas, como las líneas de un pedido? | Un array en la entidad, con su `.max()` en el schema. |
| ¿Es un límite o un valor único entre muchas? | Un [guard](/es/concepts/repositories/#hooks-de-guardado-y-guards) o un índice único. |

Querer guardar dos cosas a la vez no es motivo para meter una dentro de la otra. Pregúntate qué pasa si la segunda llega un momento después. Si no se rompe nada, guarda la primera y deja que un worker cambie la otra cuando llegue su [evento](/es/concepts/events/). Si no puede llegar tarde nunca, guarda en la entidad lo poco que necesita su regla, como un estado o un recuento, y no la lista entera.

:::caution
Un array se escribe entero en cada cambio y se lee entero en cada lista, y dos personas que añaden a la vez chocan. Uno sin `.max()` es casi siempre un módulo que falta.
:::

## Crear una

Hay dos entradas, las dos estáticas:

- `Task.create(props)` crea una tarea nueva. La llaman los casos de uso.
- `Task.fromDTO(row)` reconstruye una tarea guardada a partir de su fila. Solo la llama el repositorio, y la fila tiene que traer su `version`.

Las dos pasan por el constructor protegido de `Entity`:

```ts
super(schema, input, isNew, publicSchema?)
```

`input` es un `EntityInput<z.input<typeof TaskFields>>`: los campos del schema, cada value object como objeto o como su valor, con `id`, `createdAt` y `updatedAt` opcionales, más una `version` opcional.

Al construir la entidad, el constructor:

1. Le da un id nuevo (un UUID v7) si `input` no trae uno.
2. En una entidad nueva, pone `createdAt` y `updatedAt` a ahora, según el reloj del contexto.
3. Valida todo con el schema. Si falla, lanza `InvalidEntity`.
4. Pone `version` a `0` en una entidad nueva, o a la versión de la fila.

### Lo que necesita el schema

- Nombra `createdAt` y `updatedAt` (`z.string()`). newt los pone en cada entidad.
- Es un `z.object` o un `z.strictObject`. Se rechaza un schema que guarda claves desconocidas (`z.looseObject`, `.catchall`, `.passthrough`), o las otras columnas de una fila acabarían en la entidad.
- `version` y `deletedAt` se quitan de los datos salvo que el schema los nombre.
- Al leer una fila, un `null` en un campo que acepta `undefined` pero no `null` se omite.

## Leerla

| Miembro | Qué es |
|---|---|
| `id` | El id de la entidad. |
| `data` | Sus campos, validados. Protegido: solo lo leen los métodos de la propia entidad. |
| `version` | Cuántas veces se ha guardado. `0` hasta el primer guardado. |
| `isNew` | `true` hasta su primer guardado. |
| `isDeleted` | `true` desde que se llamó a `markAsDeleted()`. |
| `hasPendingChanges` | `true` cuando un guardado escribiría algo. |
| `toDTO()` | Una copia de sus campos, tal como los devuelve el caso de uso. |

## Cambiarla

Cambias una entidad con métodos que escribes en ella. Cada uno llama al método protegido `change(partial)`. Supón que añades `doneAt: z.string().nullable()` a `TaskFields` (y su columna, en una migración):

```ts title="src/contexts/tasks/modules/task/task.ts"
complete(): void {
  if (this.data.doneAt) {
    throw new AlreadyDone()
  }
  this.change({ doneAt: now().toISOString() })
  this.trackEvent(new Task_Completed(this.data))
  this.trackEvent(new Task_Updated(this.data))
}
```

`now` viene de `@newt-js/core` y lee el reloj del contexto. `AlreadyDone` es un error creado con `newt add error`, y `Task_Completed` y `Task_Updated` eventos creados con `newt add event`. La regla de lint `entity-updated` exige que un método que llama a `change` registre también `<Entity>_Updated`, además del evento que nombra lo que pasó. Un caso de uso llama a `task.complete()` antes de `persist` (ver [Casos de uso](/es/concepts/use-cases/#un-caso-de-uso)).

:::tip
Pon la regla en la entidad, no en el caso de uso. `complete()` rechaza una tarea ya hecha la llame quien la llame: un endpoint, un worker o un test.
:::

`change` mantiene estas reglas:

- `id` se ignora, y también un campo que recibe `undefined`: se queda como está.
- `createdAt` y `updatedAt` lanzan `UnknownEntityField`: los lleva newt.
- Un campo que el schema no tiene lanza `UnknownEntityField`.
- Se valida otra vez la entidad entera. Si ya no pasa, lanza `InvalidEntity` y no cambia nada.
- `updatedAt` pasa a ahora solo cuando un valor cambió de verdad.
- Una entidad borrada lanza `DeletedEntityNotChangeable`.
- Devuelve los campos que cambiaron. Un campo que recibe lo que ya tiene no es uno de ellos.

Un método que cuenta un evento por cambio lee lo que devuelve `change`:

```ts title="src/contexts/tasks/modules/task/task.ts"
update({ title, done }: {
  title?: string | undefined,
  done?: boolean | undefined,
}): void {
  const changed = this.change({ title, doneAt: done === undefined ? undefined : done ? now().toISOString() : null })
  if (changed.includes('title')) {
    this.trackEvent(new Task_Renamed(this.data))
  }
  if (changed.length) {
    this.trackEvent(new Task_Updated(this.data))
  }
}
```

Para borrarla, un método llama al protegido `markAsDeleted()`. El repositorio borra la fila en el siguiente guardado, o solo rellena su `deletedAt` si el repositorio usa `softDelete` (ver [Repositorios](/es/concepts/repositories/)). Una entidad nunca guardada lanza `NewEntityNotDeletable`, y una ya borrada lanza `EntityAlreadyDeleted`.

Un método de una entidad recibe sus propias palabras, escritas en el sitio: `rename({ name }: { name: string })`. La regla del lint `entity-method-params` rechaza un parámetro con tipo de DTO o con un tipo `…Props`, y pone un objeto de dos campos o más con un campo por línea. El constructor y `fromDTO` son la excepción.

## Contar lo que pasó

`trackEvent(event)` registra un [evento](/es/concepts/events/) en la entidad. El repositorio lo publica cuando `persist` guarda la entidad, en la misma transacción.

- Un evento recibe `this.data` (`task.data` en `create`): los campos tal como se guardan, con los ids de otros módulos. `toDTO()` los tiene resueltos.
- Registrar un segundo evento con el mismo nombre sustituye al primero.
- Un evento va con un cambio. Guardar una entidad que registró eventos pero no tiene nada que guardar lanza `EventWithoutChange`: cambia a la vez el campo que dice que pasó (un estado, una fecha).

## Qué cambió

| Método | Devuelve |
|---|---|
| `getChanges()` | Los campos cambiados desde que se leyó, con sus valores nuevos, o `null`. Siempre `null` en una entidad nueva o borrada. |
| `getPrevious()` | Los mismos campos con los valores que tenían al leerla, o `null`. |
| `hasChanged(field)` | Si ese campo cambió. Siempre `true` en una entidad nueva. |

`createdAt` y `updatedAt` nunca forman parte de los cambios.

## Mostrar solo algunos campos

Por defecto `toDTO()` devuelve todos los campos. Para ocultar algunos, pasa al constructor un segundo schema con menos campos:

```ts
const TaskPublicSchema = TaskFields.omit({ internalNote: true })

export class Task extends Entity<
  typeof TaskFields,
  typeof TaskPublicSchema
> {

  private constructor(input: EntityInput<z.input<typeof TaskFields>>, isNew: boolean) {
    super(TaskFields, input, isNew, TaskPublicSchema)
  }

}
```

Cada campo del schema público tiene que estar en el principal, o el constructor lanza un error.

## Referencias a otros módulos

Un pedido guarda el id de su cliente, `customerId`, y cada una de sus líneas el id de su producto, `productId`. Decláralos como las referencias del pedido, junto a sus campos, cada uno con el DTO de la entidad que nombra; su contrato las resuelve en su DTO:

```ts title="order.fields.ts"
import type { CustomerDTO } from '../customer'
import type { ProductDTO }  from '../product'

export const OrderFields = z.object({
  id: OrderId.schema(),
  customerId: CustomerId.schema(),
  lines: z.array(z.object({
    productId: ProductId.schema(),
    quantity: z.number().int().positive(),
  })).min(1).max(200),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export type OrderReferences = {
  customerId: CustomerDTO,
  lines: { productId: ProductDTO },
}
```

```ts title="order.contract.ts"
import type { DTO, Resolved } from '@newt-js/core'
import { OrderFields, type OrderReferences } from './order.fields'

/** { id, customer, lines: { product, quantity }[], createdAt, updatedAt } */
export type OrderDTO = Resolved<DTO<typeof OrderFields>, OrderReferences>
```

Una referencia es un campo llamado `<nombre>Id`, y la entidad lo enseña como `<nombre>`. Un id de su mismo tipo (el `parentId` de una tarea) no es una referencia: déjalo fuera.

La entidad recibe sus referencias como su tercer tipo:

```ts title="order.ts"
export class Order extends Entity<
  typeof OrderFields,
  typeof OrderFields,
  OrderReferences
> {

  private constructor(input: EntityInput<OrderDTO>, isNew: boolean) {
    super(OrderFields, input, isNew)
  }

  static fromDTO(dto: OrderDTO & { version: number }): Order {
    return new Order(dto, false)
  }

  static create(props: {
    customer: CustomerDTO,
    lines: { product: ProductDTO, quantity: number }[],
  }): Order {
    return new Order(props, true)
  }

  changeCustomer({ customer }: { customer: CustomerDTO }): void {
    this.change({ customer })
    this.trackEvent(new Order_Updated(this.data))
  }

}
```

- Recibe las entidades, nunca solo sus ids: `create` y `change` reciben `customer`, así que un pedido nunca apunta a un cliente que nadie cargó.
- Guarda sus ids: `this.data.customerId`, `getChanges()` y la fila en la que se guarda.
- `toDTO()` enseña las entidades en lugar de sus ids: completo, siempre.
- Un id que admite null recibe `null`, y enseña `null`.

Su repositorio las carga en cada lectura: ver [Repositorios](/es/concepts/repositories/#referencias-a-otros-módulos).

## Su vida

Esta es la vida de una tarea, desde que se crea o se lee hasta que se borra:

```mermaid
stateDiagram-v2
  state "Nueva, versión 0" as New
  state "Guardada" as Saved
  state "Cambiada" as Changed
  state "Por borrar" as Deleting
  [*] --> New: Task.create()
  [*] --> Saved: fromDTO(row)
  New --> Saved: persist
  Saved --> Changed: un método llama a change()
  Changed --> Saved: persist
  Saved --> Deleting: markAsDeleted()
  Changed --> Deleting: markAsDeleted()
  Deleting --> [*]: persist
```

Los eventos registrados con `trackEvent` esperan en la entidad y salen con el siguiente `persist`.

## Versiones

Cada guardado suma uno a `version`. El repositorio actualiza una fila solo si su versión en la base de datos sigue siendo la que leyó la entidad. Si alguien la guardó entre medias, el guardado falla con `StaleVersion` y el [caso de uso se ejecuta otra vez](/es/concepts/use-cases/#reintentos-ante-un-conflicto). Ver [Repositorios](/es/concepts/repositories/#versiones-y-conflictos).

## Tras un guardado fallido

Cuando un guardado se deshace, la entidad olvida ese guardado: su `version` y su `isNew` vuelven a lo que eran. Además queda marcada: guardarla otra vez lanza `SaveRolledBack`.

:::caution
No captures un guardado fallido para hacer `persist` de la misma entidad. Léela otra vez del repositorio y guarda la nueva.
:::

## Errores

Estos errores significan que el código hizo algo que una entidad no permite. Extienden `EntityError`, no `KnownError`, así que HTTP responde con `500`. Para dar a un cliente un `400` por una entrada mala, valídala antes con el schema en el caso de uso, como hace el código generado.

| Error | Cuándo |
|---|---|
| `InvalidEntity` | Sus datos no pasan su schema. |
| `UnknownEntityField` | `change` recibió un campo que el schema no tiene, o `createdAt`/`updatedAt`. |
| `DeletedEntityNotChangeable` | `change` sobre una entidad borrada. |
| `NewEntityNotDeletable` | `markAsDeleted` sobre una entidad nunca guardada. |
| `EntityAlreadyDeleted` | `markAsDeleted` dos veces. |
| `EventWithoutChange` | Guardar una entidad con eventos pero sin cambios. |
| `SaveRolledBack` | Guardar una entidad cuyo último guardado se deshizo. |

## Con el CLI

No hay un comando solo para una entidad: `newt add module` la escribe con su módulo, sus campos, su contrato, su repositorio y su tabla.

```sh
newt add module tasks/task
```

Ver [`newt add module`](/es/reference/cli/add-module/).
