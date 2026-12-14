---
title: Eventos y suscripciones
description: Un evento dice que algo ha pasado; una suscripción ejecuta un caso de uso cuando pasa.
sidebar:
  order: 9
---

Un evento es un pequeño registro que dice que algo ha pasado en tu aplicación, como "tarea completada". Sirve para que otras partes de la aplicación reaccionen después, sin que el código que completó la tarea sepa nada de ellas.

## Un evento

Defines un evento como una clase que extiende `DomainEvent`: un nombre y un schema de zod para lo que lleva (su *payload*).

```ts title="src/contexts/tasks/modules/task/events/task-completed.ts"
import { DomainEvent } from '@newt-js/core'
// --------------------------------------------------------
import { TaskFields }  from '../task.fields'

export class Task_Completed extends DomainEvent<typeof TaskFields> {

  static readonly eventName = 'task.completed'
  static readonly schema = TaskFields

}
```

`new Task_Completed(payload)` comprueba el payload con el schema y lanza `InvalidEvent` si no lo cumple.

Todo evento lleva:

| Campo | Qué es |
|---|---|
| `name` | el nombre que le diste, `task.completed` |
| `payload` | lo que ha parseado el schema, como JSON: cada value object, su valor |
| `data` | el payload tal como lo deja el schema, con sus value objects: lo que recibe un worker |
| `occurredAt` | cuándo se creó, como fecha ISO |

### Nombres

Un evento se llama `<módulo>.<lo que ha pasado>`, en camelCase: `task.completed`, `project.created`. El nombre forma parte de la cola de cada suscripción. Si renombras un evento, los jobs que ya esperaban con el nombre antiguo se quedan sin worker, y newt deja un aviso en el log.

### Qué puede llevar un payload

El payload se guarda como JSON y se vuelve a leer después, así que su schema debe devolver exactamente lo que recibe:

- Solo valores JSON: strings, números, booleanos, `null`, arrays y objetos planos.
- Sin `.transform()` ni `.default()`.
- [Value objects](/es/concepts/value-objects/) como su `schema()`: el payload guarda su valor, y un worker recibe otra vez el objeto.

:::tip
`newt add event` le da al evento los campos de la entidad, `TaskFields`, así que el payload es la entidad tal como cambió. Un payload más pequeño es un schema propio, campo a campo, como `z.object({ id: TaskFields.shape.id })`: el caso de uso que reacciona lee el resto de la base de datos.
:::

## Emitir un evento

Un evento solo sale cuando una entidad lo registra, con `trackEvent`, en el método que hace el cambio. Supón que `TaskFields` tiene un campo `doneAt` (mira [Entidades](/es/concepts/entities/#cambiarla)):

```ts title="src/contexts/tasks/modules/task/task.ts"
complete(): void {
  if (this.data.doneAt) {
    throw new AlreadyDone()
  }
  this.change({ doneAt: now().toISOString() })
  this.trackEvent(new Task_Completed(this.data))
}
```

Un caso de uso llama a ese método y guarda la tarea:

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

:::caution[El CLI no emite por ti]
`newt add event` escribe la clase del evento, y `newt add use-case` escribe un caso de uso que lee y guarda sin cambiar nada. Mientras ningún método de una entidad llame a `trackEvent` y ningún caso de uso llame a ese método, el evento no ocurre y ninguna suscripción a él se ejecuta.
:::

El evento sale cuando el repositorio guarda la entidad:

- Se guarda en la misma transacción que el cambio. Si el guardado falla, el evento desaparece con él; si sale bien, el evento queda guardado.
- Si registras un segundo evento con el mismo nombre antes de guardar, sustituye al primero.
- Un evento necesita un cambio. Guardar una entidad que registró un evento pero no cambió nada lanza `EventWithoutChange`.

Newt también apunta quién lo emitió: el `userId` del [actor](/es/concepts/actor-and-scope/) actual, o `null`.

## Hacer públicos los eventos: events

Un módulo declara los eventos a los que pueden reaccionar otros en su campo `events`, un `DomainEventEmitter` por evento:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
readonly events = {
  created: new DomainEventEmitter(this.bus, Task_Created),
  completed: new DomainEventEmitter(this.bus, Task_Completed),
}

readonly routes

private constructor(
  base: ContextBase,
  private readonly repository: Task_Repository,
  private readonly deps: Task_Deps,
) {
  super('task', base, deps)
  this.routes = registerTaskRoutes(base.router, this, deps)
}
```

Un `DomainEventEmitter` es una clase de evento atada al bus del contexto que la publica, `this.bus`. Por eso un módulo de otro contexto también puede suscribirse a él.

Cada clave pasa a ser algo a lo que suscribirse: `tasks.events.completed`. Su `index.ts` exporta además la clase del evento como tipo, para que un worker de otro módulo pueda tipar su payload:

```ts title="src/contexts/tasks/modules/task/index.ts"
export type { Task_Completed } from './events/task-completed'
```

## Suscripciones

Una suscripción ejecuta un caso de uso de un módulo cada vez que ocurre un evento de otro módulo. La escribes como un *worker*: una clase en la carpeta `workers/` del módulo que reacciona, un fichero cada uno, con el nombre de lo que ejecuta y con qué. Aquí `notification`, que usa `task`, avisa a la persona asignada cuando se completa una tarea:

```ts title="src/contexts/tasks/modules/notification/workers/notification.notify-assignee.on.task.completed.ts"
import { Worker }                    from '@newt-js/core'
// --------------------------------------------------------
import type { Task_Completed }       from '../../task'
import type { Notification_Deps }    from '../notification.deps'
import type { Notification_Module }  from '../notification.module'

export class Notification_NotifyAssignee_On_Task_Completed extends Worker<Notification_Module, Notification_Deps> {

  event(deps: Notification_Deps) {
    return deps.task.events.completed
  }

  run(notifications: Notification_Module, completed: Task_Completed['data']) {
    return notifications.notifyAssignee({ taskId: completed.id.value })
  }

}
```

- `event(deps)` devuelve el evento con el que se ejecuta, sacado de los `events` de un módulo que recibe.
- `run(module, data, meta)` llama exactamente a un caso de uso de su propio módulo, con lo que lleva el evento. Recibe `Task_Completed['data']`, con sus value objects; el caso de uso de otro módulo recibe su valor, `completed.id.value`.
- La clase se llama como su fichero: `notification.notify-assignee.on.task.completed.ts` contiene `Notification_NotifyAssignee_On_Task_Completed` (lint `module-files`).

El módulo lo guarda en un campo, con el nombre de la clase sin el prefijo del módulo; su contexto lo pone en marcha al abrirse, con las deps que recibió el módulo:

```ts title="src/contexts/tasks/modules/notification/notification.module.ts"
export class Notification_Module extends Module {

  readonly notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed()

  readonly events
  // ...
```

:::note[Nunca sus propios eventos]
Un módulo no se suscribe a sus propios eventos: son para los demás. Lo que su propio guardado debe hacer además, lo aplaza en ese guardado como un [flujo](/es/concepts/flows/). La regla del lint `reaction-own-events` rechaza un worker con ellos, como `task.count-done.on.task.completed.ts`.
:::

### El tercer argumento de `run`

`run` recibe también `meta`, con lo que newt sabe del evento:

| Campo | Qué es |
|---|---|
| `id` | el id del evento |
| `name` | su nombre |
| `occurredAt` | cuándo ocurrió |
| `actor` | el `userId` que lo emitió, o `null` |
| `signal` | un `AbortSignal`, que se aborta cuando el worker se para |

```ts
run(notifications: Notification_Module, completed: Task_Completed['data'], meta: { actor: string | null }) {
  return notifications.notifyAssignee({ taskId: completed.id.value, completedBy: meta.actor })
}
```

:::caution
El caso de uso se ejecuta más tarde, sin actor con sesión iniciada y en ningún [scope](/es/concepts/actor-and-scope/#scope). Llamar a `currentActor()` dentro lanza un error: pasa `meta.actor` como argumento. Para actuar dentro de una cuenta, entra en su scope desde el payload, como `workspaceScope.run(workspaceId, …)`.
:::

### Opciones

Un worker puede decir más:

| Miembro | Qué hace | Por defecto |
|---|---|---|
| `when(payload)` | el caso de uso solo se ejecuta si devuelve `true` | siempre |
| `attempts` | cuántas veces se intenta antes de marcar el job como muerto | `5` |

```ts
export class Notification_NotifyAssignee_On_Task_Completed extends Worker<Notification_Module, Notification_Deps> {

  override readonly attempts = 3

  // event y run, como arriba
}
```

`when` se comprueba al emitir el evento: si devuelve `false`, no se encola ningún job.

Su cola se llama como su clase, `<módulo>.<casoDeUso>_on_<nombre del evento>`: `notification.notifyAssignee_on_task.completed`. El nombre de la cola es como newt encuentra los jobs de una suscripción, así que renombrar el fichero y la clase de un worker deja los jobs esperando con el nombre viejo, sin worker.

## Qué pasa al emitir un evento

Esto es lo que pasa, en orden, cuando `completeTask` guarda una tarea que registró `task.completed`:

```mermaid
sequenceDiagram
  participant U as completeTask
  participant R as Repositorio
  participant D as Base de datos
  participant W as Worker
  participant S as notification.notifyAssignee
  U->>R: persist(task)
  R->>D: actualiza la fila
  R->>D: un job por suscripción
  D-->>W: el commit despierta al worker
  W->>D: coge el job
  W->>S: ejecuta el caso de uso
  alt sale bien
    W->>D: marca el job como hecho
  else lanza un error
    W->>D: reintenta más tarde, o lo marca muerto
  end
```

Los jobs se escriben en la misma transacción que el cambio, en la base de datos del contexto (el [outbox](/es/concepts/jobs-and-workers/), la cola de jobs que vive en tu base de datos). Si el caso de uso lanza un error, el job se reintenta más tarde, hasta `attempts` veces; tras el último fallo se marca como muerto.

Así, una suscripción nunca se pierde aunque el proceso se caiga: el job está en la base de datos.

La entrega es *al menos una vez*: si un worker muere a mitad de un job, otro lo vuelve a coger. Aun así, lo que guarda el caso de uso se escribe una sola vez. Su primer guardado apunta el evento en la tabla `newt_inbox` de su propio contexto, en la misma transacción que sus escrituras. Cuando el job vuelve a ejecutarse, newt encuentra ahí el evento, no ejecuta el caso de uso y da el job por terminado.

:::caution[Lo que puede ejecutarse dos veces]
El inbox cubre lo que el caso de uso guarda con sus repositorios. Lo que haga fuera de la base de datos, como mandar un correo o llamar a una API, puede ejecutarse dos veces. También un segundo guardado, si el caso de uso guarda en dos transacciones: el inbox va con la primera. Haz que esos pasos se puedan repetir sin daño. La regla del lint `worker-one-write` lo vigila: un caso de uso que ejecuta un worker escribe una vez, con un solo `persist([…])` para una lista, y al final.
:::

No hay orden entre jobs: dos eventos pueden procesarse en otro orden distinto al que ocurrieron.

## Reaccionar a eventos de otro módulo

Un módulo puede suscribirse a los eventos de otro módulo del mismo contexto. El caso de uso que se ejecuta sigue siendo suyo:

```ts title="src/contexts/tasks/modules/task/workers/task.add-first-task.on.project.created.ts"
export class Task_AddFirstTask_On_Project_Created extends Worker<Task_Module, Task_Deps> {

  event(deps: Task_Deps) {
    return deps.project.events.created
  }

  run(tasks: Task_Module, created: Project_Created['data']) {
    return tasks.addFirstTask({ projectId: created.id.value })
  }

}
```

Su cola es `task.addFirstTask_on_project.created`.

`project` es el módulo que `task` recibe como dependencia (mira [Servicios y dependencias](/es/concepts/services-and-deps/)): un módulo alcanza los eventos de otro a través de él, sin importarlos. De otro módulo, un archivo importa solo lo que ofrece su `index.ts`, por su carpeta (`'../project'`); la regla del lint `module-imports` rechaza sus archivos de `events/`.

Así es como un módulo cambia sus datos por lo que hizo otro: el otro emite un evento, y este reacciona a él en sus propios workers. Cuando es al revés, y el propio guardado de un módulo debe cambiar otro módulo que no puede usarlo, el módulo que guarda aplaza un [flujo](/es/concepts/flows/) cuyos pasos llaman a los casos de uso del otro. Consulta [la regla de escritura](/es/concepts/use-cases/#la-regla-de-escritura).

:::note
Un módulo también puede reaccionar a un evento de un módulo que publica otro contexto: `newt add worker billing/invoice <use-case> --on work/workspace/archived` escribe `workers/invoice.<use-case>.on.work.workspace.archived.ts`, cuyo `event(deps)` devuelve `deps.work.workspace.events.archived`. Consulta [Contextos y módulos](/es/concepts/contexts-and-modules/#cómo-hablan-los-contextos-entre-sí).
:::

## Oyentes que no se guardan

El método `subscribe` de un evento acepta también un handler que se ejecuta en memoria, justo después de confirmar, en la misma instancia:

```ts
tasks.events.completed.subscribe(
  payload => console.log('completed', payload.id),
  { strategy: 'fire-and-forget' },
)
```

No se guarda ningún job. Si el handler lanza un error, newt lo escribe en el log y no hace nada más. Úsalo solo para cosas que puedas permitirte perder; para trabajo real, usa un worker.

Con `{ strategy: 'broadcast' }`, el handler se ejecuta en cambio en cada instancia del contexto, como mucho una vez en cada una: al momento en la que publicó, a través del [clúster](/es/guides/scaling/#el-clúster) en las demás. Así llega un cambio guardado en una instancia a lo que las demás tienen en memoria:

```ts
tasks.events.completed.subscribe(
  payload => cache.forget(payload.id),
  { strategy: 'broadcast', missed: () => cache.clear() },
)
```

Tampoco se guarda: una instancia desconectada del clúster cuando se envía el evento no lo ejecuta nunca. `missed()`, si la suscripción lo tiene, se llama cuando su instancia puede haberse perdido eventos, como al volver a conectar o al oír un mensaje que no puede leer. Un evento que su instancia no pudo enviar lo pierden las demás, y su `missed()` no se llama: se escribe en el log. Con un `MemoryCluster`, el handler solo se ejecuta en la instancia donde se publicó el evento (mira [el clúster](/es/guides/scaling/#el-clúster)).

## En los tests

El contexto de test ejecuta los jobs en segundo plano. `context.settle()` espera hasta que todos los jobs encolados terminan:

```ts title="src/contexts/tasks/modules/task/task.module.test.ts"
test('notifyAssignee runs on task.created', async () => {
  await tasks.create({ name: 'First' })
  await context.settle()

  const queued = await context.base.database.outbox.list()
  expect(
    queued.find(
      each => each.queue === 'notification.notifyAssignee_on_task.created',
    )?.status,
  ).toBe('done')
})
```

Consulta [Testing](/es/guides/testing/).

## Con el CLI

`newt add event` escribe el fichero del evento:

```sh
newt add event tasks/task completed
```

Crea `events/task-completed.ts`, con los campos de la entidad, `TaskFields`, como payload. El `trackEvent` desde un método de la entidad lo escribes tú, `this.trackEvent(new Task_Completed(this.data))`; newt lo añade al campo `events` del módulo. Consulta [newt add event](/es/reference/cli/add-event/).

`newt add worker` ejecuta un caso de uso existente con un evento de un módulo que usa:

```sh
newt add worker tasks/notification notify-assignee --on task/completed
```

Escribe `workers/notification.notify-assignee.on.task.completed.ts`, añade el campo `notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed()` a `notification.module.ts` y exporta `Task_Completed` como tipo desde el `index.ts` de `task`. Le da el id del evento como `taskId` cuando la entrada del caso de uso toma ese campo, y como `id` si no. Para un evento `created`, cuando el caso de uso no recibe entrada, escribe también un test. Rechaza los eventos del propio módulo: mira [Flujos](/es/concepts/flows/). Consulta [newt add worker](/es/reference/cli/add-worker/).
