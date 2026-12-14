---
title: newt add use-case
description: Añade un caso de uso a un módulo, con su entrada y su test.
sidebar:
  order: 5
---

`newt add use-case` añade una cosa que hace un módulo, como completar una tarea. Escribe un método que lee la entidad por su id, la guarda y la devuelve, listo para que lo completes.

## Uso

```sh
newt add use-case <context>/<module> <use-case> [options]
```

## Argumentos

| Argumento | Significa |
|---|---|
| `context/module` | Un módulo del backend, como `tasks/task` |
| `use-case` | El nombre del caso de uso, como `complete-task` |

## Opciones

| Opción | Por defecto | Significa |
|---|---|---|
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Reglas del nombre

- Letras minúsculas y dígitos, palabras unidas por `-`, empezando por una letra: `complete-task` se convierte en el método `completeTask`.
- No `count`, `find`, `get`, `paginate` ni `search`: el lint de newt da forma a esas lecturas.
- No `name`, `useCaseRunner`, `on`, `deps` ni `events`, que tiene todo módulo, ni una palabra que JavaScript se reserva.
- No un nombre que el módulo ya tenga como miembro, o cuya entrada (`TaskCompleteTaskInput`) ya esté en `<módulo>.contract.ts`.

## Qué escribe

```sh
newt add use-case tasks/task complete-task
```

```text
  updated  src/contexts/tasks/modules/task/task.contract.ts
  updated  src/contexts/tasks/modules/task/task.module.ts
  updated  src/contexts/tasks/modules/task/task.module.test.ts
  updated  src/contexts/tasks/modules/task/index.ts

Next steps:
  change the task by a method of its entity, in task.ts, and call it before persist in completeTask
  it reads one task by its id: when it acts by another field (every task of a parent), take that field in TaskCompleteTaskInput, read them with find, persist them together, and fix its test
  bun test src/contexts/tasks/modules/task
```

El schema y el método que añade:

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
export const TaskCompleteTaskInput = z.object({
  id: TaskFields.shape.id,
})
export type TaskCompleteTaskInput = z.input<typeof TaskCompleteTaskInput>
```

```ts title="src/contexts/tasks/modules/task/task.module.ts"
  @UseCase()
  async completeTask(input: TaskCompleteTaskInput): Promise<TaskDTO> {
    const { id } = TaskCompleteTaskInput.parse(input)
    const [task] = await this.repository.find({ id }, { limit: 1 })
    if (!task) {
      throw new TaskNotFound()
    }
    await this.repository.persist(task)
    return task.toDTO()
  }
```

`index.ts` exporta el tipo de su entrada, `TaskCompleteTaskInput`, para los módulos que lo llaman. El test comprueba que el caso de uso lee la tarea por su id y la devuelve. Ejecutar el comando otra vez para el mismo caso de uso no cambia nada.

## Siguientes pasos

- Cambia la entidad con un método propio, en `<módulo>.ts`, y llámalo antes de `persist`.
- Lee una entidad por su id. Cuando actúa por otro campo, como todas las tareas de un proyecto, toma ese campo en su entrada (`projectId: TaskFields.shape.projectId`), léelas con `find`, persístelas juntas y arregla su test.
- `bun test src/contexts/<contexto>/modules/<módulo>`

## Errores

- **Faltan argumentos**: `newt add use-case takes the module and the use case, as in newt add use-case sales/order mark-paid`.
- **Un contexto o módulo que no existe**: se rechaza, con el comando que lo añade.
- **El nombre de una lectura** (`count`, `find`, `get`, `paginate`, `search`): se rechaza; nombra el caso de uso por lo que hace.
- **Un nombre que el módulo ya usa**: `Task_Module has completeTask already: name the use case by what else it does`, o su entrada ya está en `<módulo>.contract.ts`.
- **Un nombre que todo módulo o JavaScript se reserva**: `'<name>' cannot name a use case: … is a name every module or JavaScript keeps`.

Mira [Casos de uso](/es/concepts/use-cases/).
