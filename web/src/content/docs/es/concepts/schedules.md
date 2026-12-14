---
title: Tareas programadas
description: Ejecuta un caso de uso a horas fijas, como cada día a las 9:00, una sola vez entre todas tus instancias.
sidebar:
  order: 10
---

Una tarea programada ejecuta un caso de uso a horas fijas, escritas como expresión cron. Sirve para el trabajo que nadie pide con una petición: recordatorios diarios, limpiezas nocturnas, informes semanales.

## Una tarea programada

La escribes como una clase de la carpeta `tasks/` del módulo, un fichero cada una, con el nombre del caso de uso que ejecuta: su cron, y un `run` que llama a ese caso de uso.

```ts title="src/contexts/tasks/modules/task/tasks/task.remind-overdue.ts"
import { Task }              from '@newt-js/core'
// --------------------------------------------------------
import type { Task_Module }  from '../task.module'

export class Task_RemindOverdue_Task extends Task<Task_Module> {

  readonly cron = '0 9 * * *'

  run(tasks: Task_Module) {
    return tasks.remindOverdue()
  }

}
```

El caso de uso es uno más del módulo:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
@UseCase()
async remindOverdue(): Promise<void> {
}
```

El módulo guarda la tarea en un campo, con el nombre de su caso de uso más `Task`; su contexto la pone en marcha al abrirse, con su `base.schedules`:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
export class Task_Module extends Module {

  readonly remindOverdueTask = new Task_RemindOverdue_Task()

  readonly events
  // ...
```

Cuando llega la hora, la tarea emite un evento con su nombre, y el caso de uso de la tarea se ejecuta desde un job, como cualquier suscripción.

### Nombres

- La clase se llama como su fichero: `task.remind-overdue.ts` contiene `Task_RemindOverdue_Task` (lint `module-files`).
- Su tarea programada se llama `<módulo>.<casoDeUso>`: `task.remindOverdue`.
- Cada nombre se define una vez por contexto. Añadir la misma tarea dos veces lanza un error.
- Su cola es `task.remindOverdue_on_task.remindOverdue`.

### Qué recibe el caso de uso

Nada: `run(module)` llama al caso de uso sin entrada, porque una tarea programada no da ninguna.

El caso de uso se ejecuta sin [actor](/es/concepts/actor-and-scope/) y en ningún scope. Para leer las filas de todas las cuentas de un repositorio con scope, pasa `{ everyScope: true }`.

## Expresiones cron

Una expresión cron tiene cinco campos, separados por espacios:

```text
minuto  hora  día-del-mes  mes   día-de-la-semana
0-59    0-23  1-31         1-12  0-7
```

Cada campo admite:

| Forma | Ejemplo | Significa |
|---|---|---|
| `*` | `*` | todos los valores |
| un número | `9` | ese valor |
| un rango | `1-5` | del 1 al 5 |
| una lista | `0,30` | cada uno de ellos |
| un paso | `*/15`, `10-50/10`, `5/15` | cada 15, desde el inicio |

En el día de la semana, tanto `0` como `7` son domingo. Si se restringen a la vez el día del mes y el de la semana (ninguno empieza por `*`), un día vale si cumple cualquiera de los dos, como en el cron clásico.

Algunos ejemplos:

| Cron | Se ejecuta |
|---|---|
| `0 9 * * *` | cada día a las 09:00 |
| `*/15 * * * *` | cada 15 minutos |
| `0 3 * * 1-5` | de lunes a viernes a las 03:00 |
| `0 0 1 * *` | el día 1 de cada mes a las 00:00 |

No se admiten nombres (`MON`, `JAN`), `@daily`, `?`, `L` ni `#`. Una expresión incorrecta lanza un error al construir el módulo, así que la aplicación no arranca.

### Zona horaria

Todo cron se ejecuta en **UTC**. No hay opción de zona horaria.

:::caution
`0 9 * * *` son las 09:00 UTC, no las 09:00 donde están tus usuarios. Convierte tú la hora, y recuerda que el cambio de horario mueve la hora local pero no la UTC.
:::

## Qué lo ejecuta

Cada contexto arranca sus tareas programadas cuando [`runContexts`](/es/concepts/http/#arrancar-el-servidor) lo arranca, junto a su [worker](/es/concepts/jobs-and-workers/). No hay un proceso aparte que lanzar.

Las tareas miran el reloj al menos una vez por minuto, y antes si la próxima ejecución está más cerca. Una ejecución empieza como mucho un minuto después de su hora.

Cada vez que mira, hace esto con cada tarea:

```mermaid
flowchart TD
  A[Busca la última hora prevista] --> B{¿Fila en newt_schedule_tick?}
  B -- no --> C[Apunta la hora, no ejecuta nada]
  B -- sí, anterior --> D[Actualiza la fila y emite el evento]
  B -- sí, la misma --> E[Nada que hacer]
  D --> F[Un job por suscripción]
  F --> G[Un worker ejecuta el caso de uso]
```

Actualizar la fila y emitir el evento ocurren en una sola transacción, y el job se ejecuta con los mismos reintentos que cualquier [job](/es/concepts/jobs-and-workers/).

### Una sola vez entre instancias

Si ejecutas varias instancias, todas miran el reloj. Solo gana una: la fila de `newt_schedule_tick` tiene versión, y solo la primera instancia que la actualiza emite el evento. El caso de uso se ejecuta una vez por hora prevista, tengas las instancias que tengas.

### La primera ejecución y las perdidas

- La primera vez que una base de datos ve una tarea (aún no tiene fila), newt solo apunta su última hora prevista. La primera ejecución real es la siguiente.
- Si la aplicación estaba parada cuando tocaban ejecuciones, al volver se ejecuta **una vez**, por la última de ellas, no una por cada ejecución perdida.

:::note
Como una ejecución pasa por un job, sigue sus reglas: puede reintentarse y se entrega al menos una vez. Lo que guarda el caso de uso se escribe una sola vez, como con cualquier [evento](/es/concepts/events/#qué-pasa-al-emitir-un-evento); lo que haga fuera de la base de datos, como mandar un correo, puede pasar dos veces.
:::

## En los tests

El contexto de test no hace tic solo. Llama a `schedules.tick()`, adelanta el reloj de test y espera a los jobs:

```ts title="src/contexts/tasks/modules/task/task.module.test.ts"
test('remindOverdue runs at 0 9 * * *', async () => {
  await context.base.schedules.tick()
  context.clock.advance(366 * 24 * 60 * 60 * 1000)
  await context.base.schedules.tick()
  await context.settle()

  const queued = await context.base.database.outbox.list()
  expect(
    queued.find(
      each => each.queue === 'task.remindOverdue_on_task.remindOverdue',
    )?.status,
  ).toBe('done')
})
```

El primer `tick()` apunta el punto de partida; el segundo, un año después, encuentra una ejecución pendiente. Consulta [Testing](/es/guides/testing/).

## Con el CLI

`newt add task` escribe el caso de uso y la tarea que lo ejecuta:

```sh
newt add task tasks/task remind-overdue --cron "0 9 * * *"
```

Añade al módulo un caso de uso `remindOverdue` vacío, crea `tasks/task.remind-overdue.ts`, añade el campo `remindOverdueTask = new Task_RemindOverdue_Task()` al módulo y escribe un test. El caso de uso no puede recibir entrada, porque una tarea programada no da ninguna. Consulta [newt add task](/es/reference/cli/add-task/).
