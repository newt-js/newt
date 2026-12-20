---
title: Contextos y módulos
description: Cómo divide newt un backend en partes con su propia base de datos, y cada parte en tipos de cosas.
sidebar:
  order: 1
---

Un contexto es una parte de tu app con su propia base de datos, su propia API y su propia carpeta. Un módulo es un tipo de cosa dentro de un contexto, como una tarea o un proyecto, con todo lo que tu app hace con ella.

newt divide un backend así para que cada parte siga siendo pequeña. Puedes leer, probar y cambiar `chat` sin abrir `tasks`.

## Contextos

Newthub podría tener tres contextos: `tasks`, `chat` y `docs`. Cada uno tiene lo suyo:

| Qué | Dónde, para el contexto `tasks` |
|---|---|
| Su carpeta | `src/contexts/tasks/` |
| Su base de datos | `data/databases/tasks/tasks.sqlite`, o la ruta de `TASKS_DATABASE` |
| Sus migraciones | `src/contexts/tasks/migrations/` |
| Su API | bajo `/tasks/api/` |
| Sus ficheros | su propio almacenamiento |
| Sus jobs | una cola que vive en su propia base de datos |

Ver [Base de datos y migraciones](/es/concepts/database/), [Ficheros](/es/concepts/files/) y [Jobs y workers](/es/concepts/jobs-and-workers/) para cada uno.

Un contexto nunca lee las tablas de otro. En otros sitios a esta idea la llaman *bounded context*, y por eso la clase de newt se llama `BoundedContext`.

:::tip
Empieza con un contexto. Añade un segundo cuando una parte de la app tenga sus propios datos y pueda vivir sin el resto, como chat junto a tasks.
:::

## Módulos

Un módulo es un tipo de cosa de un contexto: `task` y `project` en `tasks`. Guarda una [entidad](/es/concepts/entities/) y ofrece sus [casos de uso](/es/concepts/use-cases/).

```txt
src/contexts/tasks/modules/task/
  task.module.ts       los casos de uso
  task.ts              la entidad
  task.fields.ts       qué es una tarea: sus campos
  task.contract.ts     lo que lo cruza: el DTO, las entradas, el filtro
  task.repository.ts   cómo se lee y se guarda una tarea
  task.api.ts          sus endpoints
  task.deps.ts         los otros módulos que usa
  index.ts             lo que otros módulos pueden importar de él
  events/              sus eventos, un fichero cada uno
  workers/             qué hace cuando pasa un evento de otro módulo
  tasks/               qué hace a horas fijas
  errors/  attributes/  services/
```

El lint mantiene esta forma: un módulo tiene solo estos ficheros y carpetas (más sus tests, un `task-options.ts` opcional y una carpeta `clients/`), y una entidad. Una segunda entidad es un módulo aparte. Ver [Estructura de un proyecto](/es/start/project-structure/) para cada fichero.

## Cómo hablan los módulos entre sí

Dentro de un contexto, un módulo llega a otro de dos formas:

- Llama a los casos de uso del otro, que recibe como dependencia. Ver [Servicios y dependencias](/es/concepts/services-and-deps/).
- Reacciona a los eventos del otro. Ver [Eventos y suscripciones](/es/concepts/events/).

Esa es la API de un módulo, y todo lo que otro módulo alcanza de él. De otro módulo importa solo lo que ofrece su `index.ts`, por su carpeta: `import type { ProjectDTO } from '../project'`. Un `index.ts` ofrece, nombre a nombre, los tipos de su módulo, de su contrato (DTO, entradas, filtro, orden) y de sus eventos, y sus errores (para distinguir un error conocido). La regla de lint `module-imports` rechaza el resto: sus campos, su contrato, su entidad, sus value objects, su repositorio, sus endpoints, sus workers y sus servicios. `module-index` vigila lo que puede ofrecer un `index.ts`.

## Cómo hablan los contextos entre sí

Un contexto llega a otro solo a través de los módulos que ese publica:

1. `newt publish tasks/project` hace público el campo que guarda `project` en `Tasks_Context`.
2. `newt add deps chat/message tasks` le da a `message` el contexto `tasks` entero, que `src/contexts/contexts.ts` abre antes.
3. Un caso de uso de `message` llama a `this.deps.tasks.project.get(id)`.

La regla de lint `context-imports` deja que un contexto importe solo los contextos que importa su `.context.ts`, y nunca en ciclo: si `chat` usa `tasks`, `tasks` no puede usar `chat`. `published-modules` le deja llegar solo a los módulos que el otro publica, y de ellos a lo que ofrece su `index.ts`.

## Cómo se conectan

Esto es lo que se ejecuta cuando el backend abre el contexto `tasks`:

```mermaid
flowchart TD
  A["src/contexts/contexts.ts"] --> B["Tasks_Context.open"]
  B --> C["ContextBase.open"]
  C --> E["ContextBase, con su HttpRouter"]
  E --> F["Tasks_Context.initialize"]
  F --> G["Project_Module.initialize"]
  F --> H["Task_Module.initialize"]
  G -->|"se pasa como { project }"| H
  H --> I["sus endpoints y workers"]
```

El backend abre cada contexto que aparece en `src/contexts/contexts.ts`. `place` es `'configured'`, o `'memory'` en los tests:

```ts title="src/contexts/contexts.ts"
export async function openContexts(
  platform: Platform,
  place: DataPlace,
): Promise<ContextToRun[]> {
  const tasks = await Tasks_Context.open(platform, place)
  return [tasks]
}
```

Cada contexto abre sus datos en `open` con `ContextBase.open` (su base de datos, sus ficheros y su router) y construye sus módulos en `initialize`. Un módulo que usa otro lo recibe ahí, así que el que usa se construye antes:

```ts title="src/contexts/tasks/tasks.context.ts"
const MIGRATIONS_FOLDER = join(import.meta.dir, 'migrations')

export class Tasks_Context extends BoundedContext {

  static initialize(
    base: ContextBase,
  ): Tasks_Context {
    const project = Project_Module.initialize(base)
    const task = Task_Module.initialize(base, {
      project,
    })
    return new Tasks_Context(base, { project, task })
  }

  private readonly project: Project_Module
  private readonly task: Task_Module

  private constructor(
    base: ContextBase,
    modules: {
      project: Project_Module,
      task: Task_Module,
    },
  ) {
    super('tasks', base, modules)
    base.router.mount(tasksApi(modules))
    this.project = modules.project
    this.task = modules.task
  }

  static async open(
    platform: Platform,
    place: DataPlace,
  ): Promise<Tasks_Context> {
    const site = siteOf('tasks')
    const base = await ContextBase.open({
      name: 'tasks',
      platform,
      place,
      site,
      database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
      storage: localFiles(),
    })
    base.router.authenticateWith(authenticate)
    const context = Tasks_Context.initialize(base)
    return context
  }

}
```

`siteOf('tasks')` dice dónde responde el contexto: su app en `/tasks` y su API en `/tasks/api`, salvo que `.env` los mueva. `open` devuelve el propio contexto: `runContexts` lee de su base su router, su sitio, sus apps y sus ficheros. Los tests llaman a `initialize` con una base propia, de `testContext`.

El `initialize` de cada módulo crea su repositorio y el módulo, que construye sus endpoints y sus grupos y los guarda en `api`; el `tasks.api.ts` del contexto junta los endpoints de cada módulo, y el contexto los monta en su router. Sus workers y sus tareas programadas son campos del módulo, que el contexto pone en marcha al abrirse:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
export class Task_Module extends Module {

  static initialize(
    base: ContextBase,
    deps: Task_Deps,
  ): Task_Module {
    const repository = new Task_Repository(base)
    const module = new Task_Module(base, repository, deps)
    return module
  }

  readonly addFirstTaskOnProjectCreated = new Task_AddFirstTask_On_Project_Created()

  readonly events = {
    created: new DomainEventEmitter(this.bus, Task_Created),
  }

  readonly api

  private constructor(
    base: ContextBase,
    private readonly repository: Task_Repository,
    private readonly deps: Task_Deps,
  ) {
    super('task', base, deps)
    this.api = taskApi(this, deps)
  }

}
```

:::note
`initialize` es una convención del código generado, no un método de `Module` ni de `BoundedContext`. Puedes cambiarlo como quieras.
:::

## Las clases

Rara vez tocas estas clases más allá de lo que escribe el CLI. Esta sección lista lo que ofrecen.

### ContextBase

`ContextBase` guarda lo que comparten todos los módulos de un contexto. Creas uno por contexto.

| Opción | Por defecto | Qué es |
|---|---|---|
| `name` | obligatoria | El nombre del contexto, sin `:` |
| `platform` | obligatoria | Lo que comparten todos los contextos |
| `database` | obligatoria | La base de datos del contexto |
| `clock` | reloj del sistema | De dónde sale "ahora" |
| `worker` | la de por defecto | Cómo ejecuta su worker los jobs |
| `writeRule` | `'error'` | `'off'`, `'warn'` o `'error'` |
| `guardRule` | `'error'` | `'off'`, `'warn'` o `'error'` |
| `conflictRetries` | ver la lista | Repeticiones tras un conflicto |
| `storage` | ninguno | Dónde van sus ficheros |
| `email` | ninguno | Lo que envía sus emails |

- `platform` lo comparten todos los contextos del backend: su clúster, su logger y su observabilidad. Ver [Logs y observabilidad](/es/concepts/logs/).
- `clock`: los tests pasan un reloj que pueden mover.
- `worker`: ver [Jobs y workers](/es/concepts/jobs-and-workers/).
- `writeRule`: ver [la regla de escritura](/es/concepts/use-cases/#la-regla-de-escritura). `guardRule`: ver [guards](/es/concepts/repositories/#hooks-de-guardado-y-guards).
- `conflictRetries` vale por defecto `{ times: 3, duplicates: 1, backoffMs: 10 }`. Ver [reintentos](/es/concepts/use-cases/#reintentos-ante-un-conflicto).
- `storage` es `{ private?, public? }`; `email` es lo que envía sus emails, y enviar uno sin él lanza un error. Ver [Ficheros](/es/concepts/files/) y [Email](/es/concepts/email/).

Lo que un `ContextBase` da a sus módulos:

| Campo | Qué es |
|---|---|
| `name`, `platform`, `clock`, `database` | Lo que le diste |
| `transactions` | Las transacciones de la base de datos; los módulos no las usan |
| `useCaseRunner` | Ejecuta cada caso de uso del contexto |
| `bus` | Publica los [eventos](/es/concepts/events/) del contexto |
| `worker` | Ejecuta los jobs de la cola del contexto |
| `schedules` | Sus [tareas programadas](/es/concepts/schedules/) |
| `rateLimits` | Sus límites de peticiones |
| `storage` | `storage.private` y `storage.public` |
| `email` | Envía sus emails |

Leer un `storage` que no se configuró lanza un error.

### BoundedContext

`BoundedContext` es la clase de contexto que extiendes. Su constructor recibe su `name`, su `base` y sus módulos, cada uno suyo y con su propio nombre, o lanza un error. Tiene un `name` y su `base`, y:

| Método | Qué hace |
|---|---|
| `start()` | Arranca el worker y las tareas programadas |
| `stopWorker(deadlineMs?)` | Los para, y espera hasta `deadlineMs` a los jobs en marcha |
| `close()` | Cierra la base de datos |
| `stop()` | `stopWorker()` y después `close()` |

`runContexts` (en `src/index.ts`) los llama por ti cuando el backend arranca y se para.

### Module

`Module` es la clase que extiende cada módulo. Su constructor recibe el nombre del módulo, la `base` del contexto y, si quieres, sus dependencias. Te da:

- `name`: el nombre del módulo, `'task'`.
- `useCaseRunner`: el ejecutor por el que pasan sus casos de uso.
- `bus`: `protected`, el bus de su contexto. Sus emisores van por él: `new DomainEventEmitter(this.bus, Task_Created)`.
- `addWorker(worker, deps)`: ejecuta el caso de uso de un worker cuando pasa su evento. Lo llama su contexto, por cada worker que el módulo guarda en un campo. Ver [Eventos y suscripciones](/es/concepts/events/).
- `addTask(task, schedules)`: ejecuta el caso de uso de una tarea según su cron. Lo llama su contexto, por cada tarea que el módulo guarda en un campo. Ver [Tareas programadas](/es/concepts/schedules/).

## Con el CLI

```sh
newt add context tasks
newt add module tasks/task
```

`newt add context` escribe la carpeta del contexto, su `.context.ts`, su carpeta de migraciones, sus líneas en `.env` y `.env.example`, y lo abre en `src/contexts/contexts.ts`. `newt add module` escribe un módulo con su entidad, sus casos de uso, sus endpoints, su tabla y su test, y lo añade a `<contexto>.api.ts`. Ver [`newt add context`](/es/reference/cli/add-context/) y [`newt add module`](/es/reference/cli/add-module/).
