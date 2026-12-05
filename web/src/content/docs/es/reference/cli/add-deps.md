---
title: newt add deps
description: Permite que un módulo use otro módulo de su contexto, u otro contexto entero.
sidebar:
  order: 13
---

`newt add deps` permite que un módulo llame a otro módulo del mismo contexto, como una tarea que lee su proyecto, o a otro contexto entero, como una tarea que lee un usuario de `auth`. Lo que usa se le pasa cuando arranca el contexto.

## Uso

```sh
newt add deps <context>/<module> <module | context> [options]
```

## Argumentos

| Argumento | Significado |
|---|---|
| `context/module` | El módulo que usa al otro, como `tasks/task` |
| `module` o `context` | Otro módulo del mismo contexto, como `project`, u otro contexto del backend, solo por su nombre, como `auth` |

## Opciones

| Opción | Por defecto | Significado |
|---|---|---|
| `--backend <folder>` | en el que estás | El backend, en un monorepo con varios |

También acepta los [flags globales](/es/reference/cli/overview/#flags-globales).

## Un módulo de su contexto

```sh
newt add deps tasks/task project
```

```text
  created  src/contexts/tasks/modules/task/task.deps.ts
  updated  src/contexts/tasks/modules/task/task.module.ts
  updated  src/contexts/tasks/modules/task/task.routes.ts
  updated  src/contexts/tasks/tasks.context.ts

Next steps:
  call it in a use case of task: this.deps.project
  when tasks live under a project, hang task's routes from deps.project.routes.one in task.routes.ts, keeping router in its head; newt add route takes such paths, as --path /projects/:projectId/tasks
  bun test src/contexts/tasks/modules/task
```

```ts title="src/contexts/tasks/modules/task/task.deps.ts"
import type { Project_Module } from '../project'

export type Task_Deps = {
  project: Project_Module
}
```

```ts title="src/contexts/tasks/tasks.context.ts"
  static initialize(
    base: ContextBase,
    router: HttpRouter,
  ): Tasks_Context {
    const project = Project_Module.initialize(base, router)
    const task = Task_Module.initialize(base, router, {
      project,
    })
    return new Tasks_Context(base, { task, project })
  }
```

- `<module>.deps.ts` se crea si no existe, y recibe el módulo que usa, importado de su `index.ts`.
- `<module>.module.ts` recibe `Task_Deps` en `initialize` y en su constructor, lo guarda como `this.deps` y se lo pasa a sus rutas.
- `<module>.routes.ts` también recibe `deps`, para que sus rutas puedan colgar del grupo del otro módulo.
- `<context>.context.ts` le pasa el módulo y ordena los módulos para que cada uno arranque después de los que usa.

## Otro contexto

El módulo usa el otro contexto entero, y solo llega a los módulos que ese contexto [publica](/es/reference/cli/publish/).

```sh
newt add deps tasks/task auth
```

```text
  updated  src/contexts/tasks/modules/task/task.deps.ts
  skipped  src/contexts/tasks/modules/task/task.module.ts (up to date)
  skipped  src/contexts/tasks/modules/task/task.routes.ts (up to date)
  updated  src/contexts/tasks/tasks.context.ts
  updated  src/contexts/contexts.ts
  updated  src/contexts/tasks/modules/notification/notification.module.test.ts
  updated  src/contexts/tasks/modules/project/project.module.test.ts
  updated  src/contexts/tasks/modules/task/task.module.test.ts

Next steps:
  call a module auth publishes in a use case of task: this.deps.auth.<module>.<use case>
  auth publishes a module with newt publish auth/<module>
  bun test src/contexts/tasks/modules/task
```

```ts title="src/contexts/contexts.ts"
  const auth = await Auth_Context.open(platform, place)
  const tasks = await Tasks_Context.open(platform, place, {
    auth: auth.context,
  })
```

- `<module>.deps.ts` recibe `auth: Auth_Context`.
- `<context>.context.ts` recibe un tipo `Tasks_Uses` con aquello con lo que se abre el contexto, y le pasa `uses.auth` al módulo.
- `src/contexts/contexts.ts` abre `auth` primero y se lo pasa a `tasks`.
- Los tests de cada módulo del contexto, y de cada contexto que se abre con él, también abren `auth`, en memoria.

## Siguientes pasos

- Llámalo en un caso de uso: `this.deps.project`, o `this.deps.auth.user` para un módulo que publica otro contexto.
- Para un módulo de su contexto: cuando las entidades del módulo viven bajo las del otro, cuelga sus rutas de `deps.<module>.routes.one` en `<module>.routes.ts`, dejando `router` en la cabecera de la función de rutas. [`newt add route`](/es/reference/cli/add-route/#bajo-la-ruta-de-otro-módulo) acepta esas rutas, como `--path /projects/:projectId/tasks`.
- Para otro contexto: publica los módulos a los que debe llegar con [`newt publish`](/es/reference/cli/publish/).
- `bun test src/contexts/<context>/modules/<module>`

## Errores

- **Faltan argumentos**: `newt add deps takes the module and what it uses: another module of its context, by its name, or another context whole, by its name, …`.
- **Un módulo de otro contexto** (`auth/user`): rechazado; un módulo usa otro contexto entero, solo por su nombre: `newt add deps tasks/task auth`.
- **El propio módulo**: `task cannot use itself`.
- **Su propio contexto**: rechazado; usa los otros módulos de su contexto por su nombre.
- **Ni un módulo de su contexto ni un contexto del backend**: rechazado, con [`newt add module`](/es/reference/cli/add-module/) y [`newt add context`](/es/reference/cli/add-context/).
- **Un nombre que ya usa para un contexto**: rechazado; cada clave de sus deps nombra una sola cosa.
- **Un ciclo de módulos**: `project → task → project would be a cycle: modules never use each other, even through others. If it is to check who may go on at a path, the context gives its router a guard (router.guard), and no module uses the other`.
- **Un ciclo de contextos**: `… would be a cycle: contexts never use each other, even through others`.

Consulta [Servicios y dependencias](/es/concepts/services-and-deps/).
