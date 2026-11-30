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
  notifyAssignee is given the id of task's entity as its id: change what it takes from completed, in notification.workers.ts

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
  notifications.on(deps.task.events.completed, 'notifyAssignee', completed => [
    { id: completed.id },
  ])
}
```

- `<module>.workers.ts` se crea si no existe, y recibe la línea que suscribe el caso de uso.
- `<module>.module.ts` recibe una llamada a `register<Module>Workers(module, deps)`.
- Si el caso de uso recibe una entrada, le llega `{ id }` desde el evento, o el id tal cual si su entrada es el id de la entidad (`TaskId`). Si no recibe ninguna, se llama sin nada.
- Con el evento `created`, newt también escribe un test que crea una entidad y comprueba que el job se ha ejecutado. Con otros eventos, avisa en su lugar.

## Siguientes pasos

- `bun test src/contexts/<context>/modules/<module>`

## Errores

- **Faltan argumentos o `--on`**: `newt add subscription takes the module, its use case and --on the event of another module`.
- **Un caso de uso que el módulo no tiene**: rechazado; añádelo con [`newt add use-case`](/es/reference/cli/add-use-case/).
- **Un evento del propio módulo** (`--on completed`, o `--on task/completed` desde `task`): rechazado. Los eventos de un módulo son para los demás; lo que su propio guardado debe hacer además, lo aplaza en ese guardado como un [flujo](/es/concepts/flows/).
- **Un módulo que no usa**: rechazado; permíteselo con [`newt add deps`](/es/reference/cli/add-deps/).
- **Un evento que el otro módulo no tiene**: rechazado. Añádelo allí con [`newt add event`](/es/reference/cli/add-event/).

Consulta [Eventos y suscripciones](/es/concepts/events/), [Flujos](/es/concepts/flows/) y [Jobs y workers](/es/concepts/jobs-and-workers/).
