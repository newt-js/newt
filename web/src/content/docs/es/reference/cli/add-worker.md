---
title: newt add worker
description: Ejecuta un caso de uso de un módulo cada vez que ocurre un evento de un módulo que usa.
sidebar:
  order: 8
---

`newt add worker` hace que un caso de uso se ejecute después de un evento de otro módulo, como avisar a la persona asignada cuando se completa una tarea. El caso de uso se ejecuta más tarde como un job: un trabajo pendiente en la cola que vive en tu base de datos (el *outbox*).

## Uso

```sh
newt add worker <context>/<module> <use-case> --on <event> [options]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `context/module` | Un módulo del backend, como `tasks/notification` |
| `use-case` | Un caso de uso de ese módulo, como `notify-assignee` |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--on <event>` | obligatoria | El evento con el que se ejecuta: de un módulo de su contexto que usa, `task/completed`, o de un módulo que publica otro contexto, `auth/user/created` |
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Qué escribe

```sh
newt add worker tasks/notification notify-assignee --on task/completed
```

```text
  created  src/contexts/tasks/modules/notification/workers/notification.notify-assignee.on.task.completed.ts
  updated  src/contexts/tasks/modules/notification/notification.module.ts
  updated  src/contexts/tasks/modules/task/index.ts

Warnings:
  newt cannot tell how to make completed happen for notifyAssignee, so it wrote no test of notifyAssignee on it: write one in notification.module.test.ts
  notifyAssignee is given the id of task's entity as its id: change what it takes from completed, in notification.notify-assignee.on.task.completed.ts, as { taskId: completed.id.value } when NotificationNotifyAssigneeInput takes taskId

Next steps:
  bun test src/contexts/tasks/modules/notification
```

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
    return notifications.notifyAssignee({ id: completed.id.value })
  }

}
```

- Se crea `workers/<module>.<use-case>.on.<module>.<event>.ts`, con la clase del worker, que se llama como él. Para un evento de otro contexto, su nombre dice también el contexto: `workers/<module>.<use-case>.on.<context>.<module>.<event>.ts`.
- `<module>.module.ts` recibe un campo con el worker, justo antes de `readonly events`, con su import: `readonly notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed()`. Su contexto lo pone en marcha al abrirse.
- El `index.ts` del módulo que emite exporta la clase del evento como tipo, `export type { Task_Completed } from './events/task-completed'`, para que el worker pueda tipar su payload.
- Un evento de otro contexto llega a través de sus deps: `deps.auth.user.events.created`.
- Ejecutar el comando otra vez para el mismo caso de uso y evento no cambia nada.

### Qué recibe el caso de uso

| El caso de uso | Recibe |
|---|---|
| No recibe entrada | Nada |
| Recibe el id de la entidad tal cual (`TaskId`) | El id del evento: `notifications.notifyAssignee(completed.id.value)` |
| Su entrada toma `<emisor>Id`, como `z.object({ workspaceId: NoteFields.shape.workspaceId })` | El id del evento como ese campo: `notes.archiveInWorkspace({ workspaceId: archived.id.value })` |
| Cualquier otra entrada | El id del evento como `id`: `notifications.notifyAssignee({ id: completed.id.value })`, con un aviso |

`<emisor>Id` se llama como el módulo del evento: `workspaceId` para `--on workspace/archived`, `userId` para `--on auth/user/created`. Así, un caso de uso que actúa sobre todas las notas de un workspace recibe el id del workspace:

```sh
newt add worker work/note archive-in-workspace --on workspace/archived
```

```ts title="src/contexts/work/modules/note/workers/note.archive-in-workspace.on.workspace.archived.ts"
  run(notes: Note_Module, archived: Workspace_Archived['data']) {
    return notes.archiveInWorkspace({ workspaceId: archived.id.value })
  }
```

## Avisos

- Con el evento `created` de un módulo de su contexto, para un caso de uso sin entrada, newt también escribe un test que crea una entidad y comprueba que el job se ha ejecutado. Con cualquier otro evento o caso de uso, avisa en su lugar: `newt cannot tell how to make <event> happen for <useCase>, so it wrote no test of <useCase> on it: write one in <module>.module.test.ts`.
- Un caso de uso que recibe el id del evento como `id`: `<useCase> is given the id of <emitter>'s entity as its id: change what it takes from <event>, in <worker file>, as { <emitter>Id: <event>.id.value } when <Input> takes <emitter>Id`.

## Siguientes pasos

- `bun test src/contexts/<context>/modules/<module>`

## Errores

- **Faltan argumentos o `--on`**: `newt add worker takes the module, its use case and --on the event of another module`.
- **Un caso de uso que el módulo no tiene**: `Notification_Module has no use case notifyAssignee: add it with newt add use-case tasks/notification notify-assignee`.
- **Un evento del propio módulo** (`--on completed`, o `--on task/completed` desde `task`): rechazado. Los eventos de un módulo son para los demás; lo que su propio guardado debe hacer además, lo aplaza en ese guardado como un [flujo](/es/concepts/flows/).
- **Un módulo que su contexto no tiene**: rechazado.
- **Un módulo que no usa**: `notification does not use task: let it with newt add deps tasks/notification task`.
- **Un contexto que no usa**: rechazado igual; permíteselo con [`newt add deps`](/es/reference/cli/add-deps/) `<context>/<module> <otro-contexto>`.
- **Un módulo que el otro contexto no publica**: `auth does not publish user: publish it with newt publish auth/user`.
- **Un evento que el otro módulo no tiene**: `task has no event <event>`. Añádelo allí con [`newt add event`](/es/reference/cli/add-event/).

Consulta [Eventos y suscripciones](/es/concepts/events/), [Flujos](/es/concepts/flows/) y [Jobs y workers](/es/concepts/jobs-and-workers/).
