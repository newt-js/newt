---
title: newt add subscription
description: Ejecuta un caso de uso de un módulo cada vez que ocurre un evento de un módulo que usa.
sidebar:
  order: 8
---

`newt add subscription` hace que un caso de uso se ejecute después de un evento de otro módulo, como avisar a la persona asignada cuando se completa una tarea. El caso de uso se ejecuta más tarde como un job: un trabajo pendiente en la cola que vive en tu base de datos (el *outbox*).

## Uso

```sh
newt add subscription <context>/<module> <use-case> --on <event> [options]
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
newt add subscription tasks/notification notify-assignee --on task/completed
```

```text
  created  src/contexts/tasks/modules/notification/notification.workers.ts
  updated  src/contexts/tasks/modules/notification/notification.module.ts

Warnings:
  newt cannot tell how to make completed happen for notifyAssignee, so it wrote no test of notifyAssignee on it: write one in notification.module.test.ts
  notifyAssignee is given the id of task's entity as its id: change what it takes from completed, in notification.workers.ts, as { taskId: completed.id } when NotificationNotifyAssigneeSchema picks taskId

Next steps:
  bun test src/contexts/tasks/modules/notification
```

```ts title="src/contexts/tasks/modules/notification/notification.workers.ts"
import type { Notification_Deps }   from './notification.deps'
import type { Notification_Module } from './notification.module'

export function registerNotificationWorkers(
  notifications: Notification_Module,
  deps: Notification_Deps,
): void {
  notifications.on(
    deps.task.events.completed,
    'notifyAssignee',
    completed => [{ id: completed.id }],
  )
}
```

- `<module>.workers.ts` se crea si no existe, y recibe la línea que suscribe el caso de uso.
- `<module>.module.ts` recibe la llamada a `register<Module>Workers(module, deps)`, si falta.
- Un evento de otro contexto llega a través de él: `deps.auth.user.events.created`.
- Ejecutar el comando otra vez para el mismo caso de uso y evento no cambia nada.

### Qué recibe el caso de uso

| El caso de uso | Recibe |
|---|---|
| No recibe entrada | Nada |
| Recibe el id de la entidad tal cual (`TaskId`) | El id del evento: `completed => [completed.id]` |
| Su schema de entrada elige `<emisor>Id`, como `NoteSchema.pick({ workspaceId: true })` | El id del evento como ese campo: `archived => [{ workspaceId: archived.id }]` |
| Cualquier otra entrada | El id del evento como `id`: `completed => [{ id: completed.id }]`, con un aviso |

`<emisor>Id` se llama como el módulo del evento: `workspaceId` para `--on workspace/archived`, `userId` para `--on auth/user/created`. Así, un caso de uso que actúa sobre todas las notas de un workspace recibe el id del workspace:

```sh
newt add subscription work/note archive-in-workspace --on workspace/archived
```

```ts title="src/contexts/work/modules/note/note.workers.ts"
  notes.on(
    deps.workspace.events.archived,
    'archiveInWorkspace',
    archived => [{ workspaceId: archived.id }],
  )
```

## Avisos

- Con el evento `created` de un módulo de su contexto, para un caso de uso sin entrada, newt también escribe un test que crea una entidad y comprueba que el job se ha ejecutado. Con cualquier otro evento o caso de uso, avisa en su lugar: `newt cannot tell how to make <event> happen for <useCase>, so it wrote no test of <useCase> on it: write one in <module>.module.test.ts`.
- Un caso de uso que recibe el id del evento como `id`: `<useCase> is given the id of <emitter>'s entity as its id: change what it takes from <event>, in <module>.workers.ts, as { <emitter>Id: <event>.id } when <Schema> picks <emitter>Id`.

## Siguientes pasos

- `bun test src/contexts/<context>/modules/<module>`

## Errores

- **Faltan argumentos o `--on`**: `newt add subscription takes the module, its use case and --on the event of another module`.
- **Un caso de uso que el módulo no tiene**: `Notification_Module has no use case notifyAssignee: add it with newt add use-case tasks/notification notify-assignee`.
- **Un evento del propio módulo** (`--on completed`, o `--on task/completed` desde `task`): rechazado. Los eventos de un módulo son para los demás; lo que su propio guardado debe hacer además, lo aplaza en ese guardado como un [flujo](/es/concepts/flows/).
- **Un módulo que su contexto no tiene**: rechazado.
- **Un módulo que no usa**: `notification does not use task: let it with newt add deps tasks/notification task`.
- **Un contexto que no usa**: rechazado igual; permíteselo con [`newt add deps`](/es/reference/cli/add-deps/) `<context>/<module> <otro-contexto>`.
- **Un módulo que el otro contexto no publica**: `auth does not publish user: publish it with newt publish auth/user`.
- **Un evento que el otro módulo no tiene**: `task has no event <event>`. Añádelo allí con [`newt add event`](/es/reference/cli/add-event/).

Consulta [Eventos y suscripciones](/es/concepts/events/), [Flujos](/es/concepts/flows/) y [Jobs y workers](/es/concepts/jobs-and-workers/).
