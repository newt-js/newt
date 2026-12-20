---
title: Servicios y dependencias
description: Dónde va la lógica que comparten varios casos de uso, y cómo un módulo usa otro módulo de su contexto.
sidebar:
  order: 8
---

Un servicio es una función que comparten varios casos de uso de un módulo. Una dependencia es algo que un módulo recibe de fuera al construirse, casi siempre otro módulo de su contexto cuyos casos de uso llama.

Los dos mantienen pequeño un módulo sin romper sus bordes: un servicio se queda dentro del módulo, y una dependencia es la única puerta hacia otro.

## Servicios

Un servicio vive en la carpeta `services/` del módulo, un fichero cada uno:

```ts title="src/contexts/tasks/modules/task/services/due-dates.ts"
import type { TaskDTO } from '../task.contract'

export function dueDates(task: TaskDTO): TaskDTO {
  return task
}
```

Los casos de uso lo importan y lo llaman:

```ts
import { dueDates } from './services/due-dates'
```

Escribe un servicio cuando dos casos de uso repiten los mismos pasos, como un cálculo o una comprobación que necesita varias lecturas. Una regla sobre una tarea va en la [entidad](/es/concepts/entities/), donde la reciben todos los casos de uso.

:::tip
Un servicio es una función normal. No necesita clase, ni decorador, ni registro, y lo pruebas llamándolo.
:::

Un servicio pertenece a su módulo. La regla del lint `module-imports` deja que otros módulos importen solo lo que ofrece el `index.ts` de un módulo (los tipos de su módulo, sus DTOs y sus eventos, y sus errores), así que ningún otro puede importar sus servicios.

## Dependencias

Un módulo que necesita otro módulo de su contexto lo recibe como dependencia. En Newthub, `task` usa `project`.

Sus dependencias son un tipo en `<módulo>.deps.ts`:

```ts title="src/contexts/tasks/modules/task/task.deps.ts"
import type { Project_Module } from '../project'

export type Task_Deps = {
  project: Project_Module
}
```

El `initialize` del contexto, en `tasks.context.ts`, construye primero `project` y se lo pasa a `task`:

```ts title="src/contexts/tasks/tasks.context.ts"
static initialize(
  base: ContextBase,
): Tasks_Context {
  const project = Project_Module.initialize(base)
  const task = Task_Module.initialize(base, {
    project,
  })
  return new Tasks_Context(base, { project, task })
}
```

El módulo las guarda y se las pasa al constructor de `Module`:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
private constructor(
  base: ContextBase,
  private readonly repository: Task_Repository,
  private readonly deps: Task_Deps,
) {
  super('task', base, deps)
  // ...
}
```

Un caso de uso llama entonces a los casos de uso del otro módulo:

```ts
@UseCase()
async moveToProject(input: TaskMoveToProjectInput): Promise<TaskDTO> {
  const { id, projectId } = TaskMoveToProjectInput.parse(input)
  const project = await this.deps.project.get(projectId)
  // ...
}
```

Pasar `deps` a `super` permite a newt describir la app: `describeApplication` lista, para cada módulo, los módulos que usa. Una dependencia también puede ser otro contexto entero, o cualquier objeto que tu módulo necesite, como un cliente de un servicio externo.

## Lo que se permite

- **Leer a través de los casos de uso de otro módulo.** `this.deps.project.get(...)`, `find(...)` y `paginate(...)` están bien.
- **No guardar a través de ellos.** Un caso de uso solo guarda su propio módulo: un caso de uso de `project` que guarda, llamado desde `task`, rompe la [regla de escritura](/es/concepts/use-cases/#la-regla-de-escritura) y lanza un error. Para cambiar un proyecto cuando le pasa algo a una tarea, publica un evento y deja que `project` reaccione en un worker (ver [Eventos y suscripciones](/es/concepts/events/)).
- **Sin ciclos.** Si `task` usa `project`, `project` no puede usar `task`, ni siquiera a través de un tercer módulo. `newt add deps` rechaza un ciclo.
- **Otro contexto, entero.** `newt add deps chat/message tasks` le da a `message` el contexto `tasks`, y llama a los módulos que `tasks` publica: `this.deps.tasks.project.get(id)`. Ver [cómo hablan los contextos entre sí](/es/concepts/contexts-and-modules/#cómo-hablan-los-contextos-entre-sí).

Esto es lo que `task` puede alcanzar de `project`, y lo que rechaza el lint:

```mermaid
flowchart TD
  T["módulo task"] -->|"this.deps.project: casos de uso, eventos"| P["project.module.ts"]
  T -->|"importa de '../project'"| S["index.ts de project: tipos de su módulo, DTOs y eventos; sus errores"]
  T -.->|"lo rechaza el lint"| X["campos, contrato, entidad, repositorio, value objects, endpoints, workers y servicios de project"]
  P -.->|"rechazado: un ciclo"| T
```

Lo que comprueba el lint:

| Regla | Qué rechaza |
|---|---|
| `module-imports` | Importar de otro módulo algo que no ofrece su `index.ts`: su entidad, su repositorio, sus campos, su contrato, sus value objects, sus endpoints, sus workers o sus servicios. |
| `module-index` | Un `index.ts` que ofrece más que los tipos de su módulo, sus DTOs y sus eventos, y sus errores. |
| `module-files` | Un fichero o carpeta que un módulo no tiene. `services/` y `<módulo>.deps.ts` están permitidos. |
| `module-transactions` | Que un módulo abra una transacción propia. |

:::caution
No importes el repositorio de otro módulo para leer su tabla "solo esta vez". El lint lo rechaza: leerías sus datos por detrás de sus casos de uso, y un cambio en ese módulo podría romper el tuyo. Llama a su caso de uso.
:::

:::note
El id que un módulo guarda de la entidad de otro, como el `projectId` de una tarea, es un value object de su propio módulo, `class ProjectId extends Uuid`: a `project` le pasa su valor, `projectId.value`. Ver [Value objects](/es/concepts/value-objects/).
:::

## Recursos anidados

Algunas URLs ponen un recurso dentro de otro: las notas de una carpeta responden en `/notes/api/folders/:folderId/notes`. Supón que un contexto `notes` tiene dos módulos, y `note` usa `folder` para comprobar que una carpeta existe antes de meter una nota en ella. `folder` no puede servir esa URL: necesitaría `note`, y `note` ya usa `folder`, un ciclo.

Así que newt sigue dos reglas:

- **Un endpoint anidado es del módulo que lee o cambia**, y se escribe en el grupo que expone el padre.
- **Un padre nunca usa a sus hijos.** Emite eventos que ellos siguen, y ellos le cuentan lo que tiene que saber por sus workers.

### El hijo escribe sus endpoints en el grupo del padre

La función de API de cada módulo devuelve sus endpoints y sus grupos, y el módulo los guarda en `api`. `folder` expone `collection`, un grupo en `/folders`, e `item`, un grupo en `/folders/:folderId`; ninguno hace nada por sí mismo:

```ts title="src/contexts/notes/modules/folder/folder.api.ts"
collection: group('/folders'),
item: group('/folders/:folderId'),
```

Cuando `note` usa `folder` (`newt add deps notes/note folder`), su función de API recibe sus deps, y escribe las notas de una carpeta en ese grupo. `params.folderId` tiene tipo:

```ts title="src/contexts/notes/modules/note/note.api.ts"
export function noteApi(notes: Note_Module, deps: Note_Deps) {
  return {
    endpoints: [
      deps.folder.api.item.get('/notes', {
        query: PageQuery,
        handler: ({ params, query }) => notes.paginateInFolder(params.folderId, query),
      }),
      // ...
    ],
    // ...
  }
}
```

Si `folder` cambia su URL, sus notas se mueven con ella. Su caso de uso lee la carpeta a través de `folder`, así que una carpeta que no existe responde `404` en lugar de una lista vacía:

```ts title="src/contexts/notes/modules/note/note.module.ts"
@UseCase()
async paginateInFolder(
  folderId: string,
  page: PageRequest,
): Promise<Page<NoteDTO>> {
  await this.deps.folder.get(folderId)
  return this.paginate({ folderId }, page)
}
```

Un hijo también expone sus grupos, sacados de los de su padre, y sus propios hijos escriben en ellos los suyos. Así, los comentarios de una nota se escriben en `deps.note.api.item`:

```ts title="src/contexts/notes/modules/note/note.api.ts"
collection: deps.folder.api.item.group('/notes'),
item: deps.folder.api.item.group('/notes/:noteId'),
```

La regla [`route-parent`](/es/reference/lint/#newtroute-parent) comprueba que ningún módulo escribe el camino de otro.

### Quién puede entrar en el padre

Supón que solo los miembros de una carpeta pueden ver lo que hay dentro, y que los miembros son un módulo, `folderMember`, que usa `folder`. `folder` no puede preguntarle, y ningún hijo debería comprobarlo por los demás. Quién puede entrar lo dice el contexto, con un [guard](/es/concepts/http/#guards):

```ts title="src/contexts/notes/notes.context.ts"
base.router.guard('/folders/:folderId', async request => {
  await folderMember.current(request.params.folderId)
})
```

Cubre los endpoints de la carpeta y los que sus hijos escriben bajo ella, sin que ningún módulo lo sepa.

### El padre cambia, los hijos le siguen

Borrar una carpeta debería borrar sus notas. `folder` borra la carpeta y emite `folder.deleted`; `note` se suscribe a él a través de sus deps con un worker, que el módulo guarda en un campo, `readonly deleteInFolderOnFolderDeleted = new Note_DeleteInFolder_On_Folder_Deleted()`, y borra las notas de la carpeta en un job:

```ts title="src/contexts/notes/modules/note/workers/note.delete-in-folder.on.folder.deleted.ts"
export class Note_DeleteInFolder_On_Folder_Deleted extends Worker<Note_Module, Note_Deps> {

  event({ folder }: Note_Deps) {
    return folder.events.deleted
  }

  run(notes: Note_Module, deleted: Folder_Deleted['data']) {
    return notes.deleteInFolder(deleted.id.value)
  }

}
```

### Los hijos cambian, el padre lleva la cuenta

Supón que una carpeta muestra cuántas notas tiene. `folder` no puede escuchar a `note`, que no usa, y `note` nunca escucha sus propios eventos. Así que el guardado de una nota aplaza un [flujo](/es/concepts/flows/) que cuenta las notas de la carpeta y se lo dice a `folder`, cada cosa en un paso:

```ts title="src/contexts/notes/modules/note/note.module.ts"
private async save(note: Note, folderId: string): Promise<void> {
  await this.repository.persist(note, {
    defer: [this.flow(this.countInFolder, { folderId }, { key: `folder:${folderId}` })],
  })
}

/** Le dice a su carpeta cuántas notas tiene. */
@Flow()
private async countInFolder(step: Step, { folderId }: { folderId: string }): Promise<void> {
  const notes = await step('count', () => this.repository.count({ folderId }))
  await step('folder', () => this.deps.folder.countNotes({ id: folderId, notes }))
}
```

La clave hace que muchas notas guardadas a la vez cuenten una sola vez. Componer casos de uso de varios módulos es cosa de los workers y los flujos: un endpoint solo lee y llama.

## Con el CLI

```sh
newt add service tasks/task due-dates
newt add deps tasks/task project
```

`newt add service` escribe `services/due-dates.ts`, una función sobre el DTO del módulo. `newt add deps` escribe `task.deps.ts` (o le añade una línea), pasa `{ project }` en `Tasks_Context.initialize` y conecta el constructor del módulo y su API. Si le das un contexto en lugar de un módulo, le da al módulo ese contexto entero. Rechaza un módulo que se usa a sí mismo y un ciclo. Ver [`newt add service`](/es/reference/cli/add-service/) y [`newt add deps`](/es/reference/cli/add-deps/).
