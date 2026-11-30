---
title: Flujos
description: Lo que un guardado de un módulo debe hacer además, aplazado en ese mismo guardado y ejecutado paso a paso en el worker.
sidebar:
  order: 9.5
---

Un flujo es lo que un guardado de un módulo debe hacer además, una vez confirmado: decirle a un proyecto cuántas de sus tareas están hechas, gastar el enlace con el que se fijó una contraseña, mandar el correo de una invitación. El guardado lo aplaza, newt lo guarda con el guardado, y el worker lo ejecuta paso a paso, cada paso un caso de uso.

Los flujos existen porque un módulo nunca escucha sus propios eventos. Sus eventos son para los otros módulos; lo que provoca su propio guardado, lo dice ahí mismo, en el guardado.

## Aplazar un flujo

Un flujo es un método privado del módulo, marcado con `@Flow()`. Recibe `step` y su entrada. Un guardado lo aplaza con `defer`:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
import { Flow } from '@newt-js/core'
import type { Step } from '@newt-js/core'

@UseCase()
async complete(input: TaskCompleteDTO): Promise<TaskDTO> {
  const { id } = TaskCompleteSchema.parse(input)
  const task = await this.taskOf(id)
  task.complete(this.base.clock.now())
  const { projectId } = task.toDTO()
  await this.repository.persist(task, {
    defer: [this.flow(this.countDone, { projectId }, { key: `project:${projectId}` })],
  })
  return task.toDTO()
}

/** Le dice a su proyecto cuántas de sus tareas están hechas. */
@Flow()
private async countDone(step: Step, { projectId }: { projectId: string }): Promise<void> {
  const done = await step('count', () => this.repository.count({ projectId, state: 'done' }))
  await step('project', () => this.deps.project.setDone({ id: projectId, done }))
}
```

- `this.flow(method, input, options?)` nombra el flujo y lo que recibe. Su entrada es JSON: se guarda en la base de datos.
- La fila del flujo (en `newt_flow`) y su job (en `newt_job`) se escriben en la transacción del guardado. Un guardado que se deshace no deja ningún flujo; un guardado que confirma siempre ejecuta su flujo.
- Un flujo es del propio módulo: `this.flow` es `protected`, así que ningún otro módulo lo aplaza. Se ejecuta como `task.countDone`, que también es su cola.
- `@Flow()` nunca es público: un método público de un módulo es un caso de uso (lint `use-case-public-methods`).

## Pasos

`step(name, fn)` ejecuta `fn` una vez, como un caso de uso propio (`task.countDone.count`), y guarda lo que da con el flujo, en la misma transacción que lo que guarda. Cuando el flujo se ejecuta otra vez, como tras una caída o un paso que falla, cada paso que terminó devuelve lo que dio, y el flujo sigue desde el primero que no terminó.

Así, un paso es la unidad de trabajo y de reintento:

- **Un paso, un módulo guardado.** Un paso es un caso de uso, así que cumple [la regla de escritura](/es/concepts/use-cases/#la-regla-de-escritura): guarda un solo módulo. Puede llamar a un caso de uso de otro módulo que guarda (`this.deps.project.setDone`), como haría un worker.
- **Lo que da un paso es JSON**, o nada: se guarda como del flujo.
- **Cada paso tiene un nombre propio**, escrito como string. Su resultado se guarda por su nombre: dos pasos con el mismo nombre darían al segundo el resultado del primero.

### Entre pasos

Un flujo que se reanuda vuelve a ejecutar su método desde el principio, así que lo que hace entre pasos también se vuelve a ejecutar. Tiene que hacer lo mismo cada vez: nada de hora, nada de azar, nada leído ni escrito. Lee y escribe en un paso, y decide entre pasos con lo que dieron:

```ts
@Flow()
private async countDone(step: Step, { projectId }: { projectId: string }): Promise<void> {
  const done = await step('count', () => this.repository.count({ projectId, state: 'done' }))
  // Decidido con lo que dio un paso: lo mismo cada vez que se vuelve a ejecutar.
  if (done === 0) {
    return
  }
  await step('project', () => this.deps.project.setDone({ id: projectId, done }))
}
```

La regla del lint `flow-steps` lo vigila: en un `@Flow()`, `this.deps`, `this.repository` y `this.base` solo se usan dentro de un paso, cada paso se nombra con un string una sola vez, y ningún paso va dentro de otro.

## Claves

Un flujo que recalcula algo a partir de lo guardado, como una cuenta, solo necesita ejecutarse una vez para muchos guardados hechos seguidos. Dale una clave:

```ts
this.flow(this.countDone, { projectId }, { key: `project:${projectId}` })
```

Los flujos con el mismo nombre y la misma clave se esperan entre sí: como mucho uno se ejecuta y uno espera. Un guardado que aplaza uno mientras otro ya espera no añade nada, porque el que espera leerá lo que escribió este guardado. Dos guardados a la vez se ponen en fila en un guard con el nombre del flujo y su clave, así que ninguno deja de ver al otro.

- Una clave no lleva puntos ni espacios: `project:42`.
- Una clave agrupa solo flujos con el mismo nombre: `countDone` y `countLate` de `project:42` no se esperan entre sí.
- Usa una clave solo en un flujo que lee lo que necesita al ejecutarse. Un flujo que hace algo por cada guardado, como mandar un correo, no lleva ninguna.

## Qué lleva un flujo

- **Su entrada**, como JSON.
- **Los scopes en los que se aplazó.** Todo scope hecho con `defineScope` se captura cuando el guardado aplaza el flujo y se vuelve a entrar en él cuando se ejecuta, así que un flujo aplazado dentro del scope de un equipo se ejecuta dentro de él. Mira [Scopes en jobs](/es/concepts/actor-and-scope/#scopes-en-jobs).
- **No el actor.** Igual que un job, un flujo se ejecuta como el worker. Un paso que tiene que actuar por alguien lo dice con `runAsActor`.

## Cuando un flujo falla

Un paso que lanza un error hace fallar el job del flujo, que se reintenta más tarde con su espera, hasta los `attempts` del worker (mira [Reintentos y jobs muertos](/es/concepts/jobs-and-workers/#reintentos-y-jobs-muertos)). Cada intento empieza desde el primer paso que no terminó.

Cuando se abandona su job, el flujo queda `failed`, y el siguiente flujo que espera con su clave, si lo hay, se ejecuta igualmente. Los flujos `done` o `failed` se borran pasado un tiempo, como los jobs antiguos.

:::caution[Lo que puede ejecutarse dos veces]
Un paso guarda lo que guarda en su transacción, junto con su resultado. Lo que haga fuera de la base de datos, como mandar un correo, se vuelve a ejecutar si el paso falla antes de confirmar. Haz ese paso corto y que eso sea lo último que hace antes de guardar.
:::

## Un flujo o una suscripción

| Un módulo… | Lo escribe como |
|---|---|
| lee otro módulo | una llamada a su caso de uso, `this.deps.project.get(id)` |
| reacciona a lo que hizo otro módulo | una suscripción en su propio `*.workers.ts`, `tasks.on(deps.project.events.archived, 'archiveAll', …)` |
| cambia otro módulo, o a sí mismo, por su propio guardado | un flujo que aplaza en ese guardado |
| cuenta a los demás lo que ha pasado | un evento, para que se suscriban |

Un módulo nunca se suscribe a sus propios eventos: la regla del lint `reaction-own-events` lo rechaza, y `newt add subscription` también.

## Flujos de un módulo de agente

Un `AgentModule` guarda sus turnos él mismo. Para hacer algo cuando se responde un turno, su módulo dice qué flujos aplaza ese guardado:

```ts
protected override answered({ id, input }: ProposalAgentTurnDTO): FlowCall[] {
  return workspaceScope.run(input.workspaceId, () => [this.flow(this.conclude, { id })])
}
```

Un turno que falla no aplaza ninguno.

## En los tests

Los flujos se ejecutan en el worker, como los jobs. `context.settle()` espera hasta que todos los jobs, y por tanto todos los flujos, terminan:

```ts
await tasks.complete({ id })
await context.settle()

expect(await projects.get(projectId)).toMatchObject({ done: 1 })
```

## Con el CLI

Todavía ningún comando escribe un flujo: escribe a mano el método `@Flow()` y su `defer`. `newt add subscription` rechaza los eventos del propio módulo, y dice que aplaces un flujo en su lugar. Consulta [newt add subscription](/es/reference/cli/add-subscription/).
