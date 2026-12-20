---
title: Casos de uso
description: Los métodos de un módulo que hacen lo que hace tu app, y lo que newt hace alrededor de cada uno.
sidebar:
  order: 2
---

Un caso de uso es una cosa que hace tu app, como crear una tarea o completarla. En código, es un método de un módulo marcado con `@UseCase()`.

Los endpoints, los workers, las tareas programadas y los tests llaman a casos de uso. newt ejecuta cada llamada de la misma forma, así que los reintentos, las reglas y las trazas funcionan en todas partes.

## Un caso de uso

`newt add use-case tasks/task complete-task` escribe un método que lee la tarea y la guarda. Todavía no cambia nada: el cambio es la línea que añades tú, aquí `task.complete()` (su código está en [Entidades](/es/concepts/entities/#cambiarla)).

```ts title="src/contexts/tasks/modules/task/task.module.ts"
@UseCase()
async completeTask(input: TaskCompleteTaskInput): Promise<TaskDTO> {
  const { id } = TaskCompleteTaskInput.parse(input)
  const [task] = await this.repository.find({ id }, { limit: 1 })
  if (!task) {
    throw new TaskNotFound()
  }
  task.complete()
  await this.repository.persist(task)
  return task.toDTO()
}
```

Lee una tarea por su id. Uno que actúa por otro campo (todas las tareas de un proyecto) toma ese campo en su entrada, las lee con `find` y las guarda con un solo `persist([…])`.

:::caution
Hasta que añadas el cambio, el caso de uso generado no guarda nada ni emite ningún evento. Guardar una entidad que no cambió no escribe nada.
:::

La forma es siempre la misma:

1. Comprueba la entrada con su schema.
2. Lee la entidad a través del repositorio.
3. La cambia con sus propios métodos.
4. La guarda con `persist`.
5. Devuelve un DTO, un objeto plano (ver [Schemas y DTOs](/es/concepts/schemas-and-dtos/)).

## Qué pasa en una llamada

Esto es lo que pasa cuando un endpoint, un worker o un test llama a `completeTask`:

```mermaid
sequenceDiagram
  participant C as Quien llama
  participant U as @UseCase
  participant M as completeTask
  participant R as Repositorio
  participant D as Base de datos
  C->>U: completeTask({ id })
  U->>M: ejecuta tu método
  M->>R: find({ id })
  R->>D: lee la fila
  M->>M: task.complete()
  M->>R: persist(task)
  R->>D: abre la transacción
  R->>D: actualiza si la versión coincide
  R->>D: encola un job por suscripción
  R->>D: commit
  alt alguien guardó antes la fila
    R-->>U: StaleVersion
    U->>M: espera y lo ejecuta otra vez
  else guardado
    M-->>U: TaskDTO
  end
  U-->>C: TaskDTO
```

## Lo que `@UseCase` hace alrededor de tu método

| Qué | Cómo |
|---|---|
| Le da nombre | `<módulo>.<método>`, como `task.completeTask`, y lo registra, así que `describeApplication` lo lista. |
| Usa el reloj del contexto | Cada "ahora" dentro de él sale del reloj del contexto, que los tests pueden mover. |
| Lo observa | Cada ejecución va a la observabilidad de la plataforma: su traza, su tiempo, sus reintentos. Ver [Logs y observabilidad](/es/concepts/logs/). |
| Lo reintenta ante un conflicto | Cuando dos guardados chocan, ejecuta tu método otra vez. Ver [Reintentos ante un conflicto](#reintentos-ante-un-conflicto). |
| Comprueba la regla de escritura | Un caso de uso guarda solo su propio módulo. Ver [La regla de escritura](#la-regla-de-escritura). |

`@UseCase` **no** abre una transacción. Cada `persist` es una transacción, y los eventos que registró la entidad se guardan en esa misma transacción (ver [Repositorios](/es/concepts/repositories/#guardar)). Para guardar varias entidades del módulo a la vez, pásalas todas a un solo `persist`.

:::tip
`persist([first, second])` guarda las dos o ninguna. Dos llamadas a `persist` son dos transacciones: la primera queda guardada aunque falle la segunda.
:::

Quién ejecuta el caso de uso, el *actor*, sale de la petición o del evento que lo lanzó, y cada evento que publica lo registra. Ver [Actor y scope](/es/concepts/actor-and-scope/).

## Opciones

`@UseCase()` recibe una opción:

| Opción | Por defecto | Qué hace |
|---|---|---|
| `retryOnConflict` | `true` | `false` desactiva los reintentos ante un conflicto, para este caso de uso y para toda la llamada de la que forma parte. |

```ts
@UseCase({ retryOnConflict: false })
async notifyAssignee(input: TaskNotifyAssigneeInput): Promise<TaskDTO> {
  // ...
}
```

:::caution
Un reintento ejecuta tu método entero otra vez. Si envía un email o llama a otro servicio antes de guardar, eso pasa dos veces. Desactiva los reintentos, o haz ese trabajo en un worker que reaccione a un evento.
:::

## Reintentos ante un conflicto

Dos peticiones pueden cambiar la misma tarea a la vez. El segundo guardado falla entonces con un *conflicto de concurrencia*:

- `StaleVersion`: alguien guardó la fila después de que la leyeras.
- `DuplicateValue`: alguien ocupó mientras tanto un valor único.
- `TransactionConflict`: en Postgres o MySQL, la base de datos rechazó la transacción porque otra se cruzó.

El caso de uso los captura, espera un poco y ejecuta tu método entero otra vez, que vuelve a leer la fila. Cualquier otro error llega directamente a quien llamó.

Lo configuras en la opción `conflictRetries` del contexto:

| Campo | Por defecto | Qué es |
|---|---|---|
| `times` | `3` | Reintentos como máximo, después de la primera ejecución. |
| `duplicates` | `1` | De esos, cuántos pueden seguir a un `DuplicateValue`. Nunca más que `times`. |
| `backoffMs` | `10` | Antes del reintento *n*, espera un tiempo aleatorio de hasta `backoffMs × n` milisegundos. |

```ts
new ContextBase({
  name: 'tasks',
  platform,
  database,
  conflictRetries: { times: 5 },
})
```

Solo reintenta el caso de uso más externo. Cuando un caso de uso llama a otro, un conflicto en el interno sube al externo, que vuelve a empezar desde el principio.

Cuando se acaban los reintentos, el conflicto llega a quien llamó: HTTP responde con `409` (ver [Errores](/es/concepts/errors/)).

## Los casos de uso generados

`newt add module` escribe cinco casos de uso. Todos los módulos leen igual:

| Caso de uso | Recibe | Devuelve | Si nada coincide |
|---|---|---|---|
| `create(input)` | un `TaskCreateInput` | el nuevo `TaskDTO` | |
| `get(id)` | un `string`, el id | un `TaskDTO` | lanza `TaskNotFound` |
| `find(criteria, sort?)` | un `TaskFilter`, un `TaskSort` | `TaskDTO[]` | `[]` |
| `paginate(criteria, page)` | un `TaskFilter`, un `PageRequest` | `Page<TaskDTO>`, los más nuevos primero | una página sin elementos |
| `count(criteria)` | un `TaskFilter` | cuántos, un `number` | `0` |

```ts title="src/contexts/tasks/modules/task/task.module.ts"
@UseCase()
async create(input: TaskCreateInput): Promise<TaskDTO> {
  const props = TaskCreateInput.parse(input)
  const task = Task.create(props)
  await this.repository.persist(task)
  return task.toDTO()
}

@UseCase()
async get(id: string): Promise<TaskDTO> {
  const [task] = await this.repository.find(
    { id: new TaskId(id) },
    { limit: 1 },
  )
  if (!task) {
    throw new TaskNotFound()
  }
  return task.toDTO()
}

@UseCase()
async find(
  criteria: TaskFilter,
  sort?: TaskSort,
): Promise<TaskDTO[]> {
  const found = await this.repository.find(
    TaskFilter.toCriteria(criteria),
    { orderBy: TaskFilter.toOrder(sort) },
  )
  return found.map(each => each.toDTO())
}

@UseCase()
async paginate(
  criteria: TaskFilter,
  page: PageRequest,
): Promise<Page<TaskDTO>> {
  const found = await this.repository.paginate(
    TaskFilter.toCriteria(criteria),
    page,
    { newestFirst: true },
  )
  return mapPage(found, each => each.toDTO())
}

@UseCase()
async count(criteria: TaskFilter): Promise<number> {
  return this.repository.count(TaskFilter.toCriteria(criteria))
}
```

Una búsqueda por texto tiene su propia forma: `search(text, page)`, donde `text` es un `SearchText` y `page` un `PageRequest`. `get` lee uno por su id; para leer uno por cualquier otro campo, usa `find`. Para contar por un campo (cuántos de cada tipo), llama a `count` una vez por valor. La regla del lint `use-case-reads` mantiene `find`, `get`, `paginate` y `count` libres de texto, `count` con exactamente `(criteria)`, y `search` con exactamente esos dos parámetros.

## Reglas que mantiene el lint

- **Cada método público de un módulo es un caso de uso** (`use-case-public-methods`). Un método que solo llama el propio módulo es `private`.
- **A otro módulo se le llama una vez por lote, nunca una por elemento** (`use-case-batched`).
- **Las salidas enseñan entidades, nunca los ids que guardan** (`use-case-resolved`). Ver [Referencias a otros módulos](#referencias-a-otros-módulos).
- **Las entradas dicen lo que son** (`use-case-params`). Un parámetro es un tipo del contrato del módulo, o un solo atributo (un id) como `string` o `number` a secas; nunca `unknown`, `any` ni un objeto escrito en el sitio. Un parámetro con tipo de entrada (`z.input<typeof XInput>`) se valida con `XInput` en el caso de uso, o en un método privado al que se lo pase.

## Llamar a un caso de uso desde otro

Desde el mismo módulo, llámalo sobre `this`:

```ts
const task = await this.get(id)
```

Desde otro módulo del contexto, llámalo sobre el módulo que recibiste como dependencia (ver [Servicios y dependencias](/es/concepts/services-and-deps/)):

```ts
const project = await this.deps.project.get(projectId)
```

La llamada interna forma parte de la externa: una traza, un bucle de reintentos.

### La regla de escritura

Un caso de uso lee cualquier módulo, pero solo guarda el suyo. Si `task.completeTask` llama a un caso de uso de `project` que guarda, ese guardado lanza:

```txt
[write rule] task.completeTask writes to tasks.project outside a worker: write it from a worker reacting to an event
```

Para cambiar un proyecto cuando se completa una tarea, o bien `project` reacciona al evento de la tarea en un worker propio (ver [Eventos y suscripciones](/es/concepts/events/)), o bien, cuando `project` no puede usar `task`, el guardado de la tarea aplaza un [flujo](/es/concepts/flows/) cuyo paso llama a un caso de uso de `project`. Así cada módulo guarda en su propia transacción, y un fallo en uno no deshace el otro.

Hay una segunda comprobación que vale también dentro de los workers y los pasos de los flujos: una transacción guarda un solo módulo. Guardar dos módulos en una transacción lanza `[write rule] … one module per transaction`.

La opción `writeRule` del contexto dice qué pasa cuando se rompe la regla:

| Valor | Qué pasa |
|---|---|
| `'error'` (por defecto) | El guardado lanza un error. |
| `'warn'` | Escribe un aviso en el log una vez por sitio, y sigue. |
| `'off'` | Nada. |

## Referencias a otros módulos

Un caso de uso nunca devuelve un id que guarda de la entidad de otro módulo: devuelve el DTO de la entidad, que enseña esa entidad en su lugar, `customer` y no `customerId`. Declara las referencias en la entidad (ver [Entidades](/es/concepts/entities/#referencias-a-otros-módulos)) y dale a su repositorio cómo se cargan (ver [Repositorios](/es/concepts/repositories/#referencias-a-otros-módulos)): `find`, `get`, `paginate` y cualquier otro caso de uso devuelven entonces `toDTO()`, sin hacer nada más. Hay un solo `find`, nunca un `findWithCustomer`.

Las lecturas llegan completas del repositorio. Una escritura le da a la entidad lo que nombra su entrada: el caso de uso lo carga del otro módulo, con un `find` por referencia, y toma cada una con `referenced`, que lanza `ReferenceNotFound` (`400`) cuando no está, antes de guardar nada.

```ts title="order.module.ts"
@UseCase()
async create(input: OrderCreateInput): Promise<OrderDTO> {
  const { customerId, lines } = OrderCreateInput.parse(input)
  const customers = await this.deps.customer.find({ id: customerId })
  const products = await this.deps.product.find({ field: 'id', op: 'in', value: lines.map(line => line.productId) })

  const order = Order.create({
    customer: referenced(customers, customerId, 'customer'),
    lines: lines.map(({ productId, quantity }) => ({ product: referenced(products, productId, 'product'), quantity })),
  })
  await this.repository.persist(order)
  return order.toDTO()
}

@UseCase()
async changeCustomer(input: OrderChangeCustomerInput): Promise<OrderDTO> {
  const { id, customerId } = OrderChangeCustomerInput.parse(input)
  const [order] = await this.repository.find({ id }, { limit: 1 })   // whole, as every read
  if (!order) {
    throw new OrderNotFound()
  }
  const customers = await this.deps.customer.find({ id: customerId })
  order.changeCustomer({ customer: referenced(customers, customerId, 'customer') })
  await this.repository.persist(order)   // stores the new customerId
  return order.toDTO()
}
```

- Carga cada referencia de la entrada en una sola llamada: todos los productos de las líneas en un `find`, nunca uno por línea.
- Lo que viene de otro módulo está como está ahora. Lo que debe quedarse como estaba al hacer el pedido, como el precio de una línea, se guarda en la línea.
- Las entradas reciben ids, `customerId`; las salidas enseñan entidades, `customer`.

La regla del lint `use-case-resolved` rechaza un caso de uso que devuelve un id que guarda, y `use-case-batched` una llamada a otro módulo por cada elemento.

## Con el CLI

```sh
newt add use-case tasks/task complete-task
```

Añade el método a `task.module.ts`, su entrada a `task.contract.ts`, el tipo de la entrada a `index.ts` y un test. Rechaza los nombres `count`, `find`, `get`, `paginate` y `search`. Para llamarlo por HTTP, añade un endpoint con `newt add route`. Ver [`newt add use-case`](/es/reference/cli/add-use-case/) y [`newt add route`](/es/reference/cli/add-route/).

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
export const TaskCompleteTaskInput = z.object({
  id: TaskFields.shape.id,
})
export type TaskCompleteTaskInput = z.input<typeof TaskCompleteTaskInput>
```
