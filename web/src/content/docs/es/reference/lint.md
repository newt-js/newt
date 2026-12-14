---
title: Reglas de lint
description: Cada regla de @newt-js/lint, con lo que comprueba, un ejemplo mal y otro bien, y por qué.
sidebar:
  order: 4
---

`@newt-js/lint` es un preset de ESLint que mantiene todos los módulos de tu app construidos igual. Existe para que quien escriba el código, una persona o un agente de IA, vaya por los mismos raíles: los mismos ficheros, los mismos imports, y escrituras solo a través del repositorio.

## Configuración

`newt init` escribe este fichero en la raíz del backend:

```ts title="eslint.config.ts"
import { newt } from '@newt-js/lint'

export default newt({
  root: import.meta.dirname,
  contexts: { folder: 'src/contexts' },
})
```

Se ejecuta con el script `lint`, que lanza ESLint con Bun para que cargue el TypeScript del paquete tal cual:

```sh
bun run lint   # bun --bun eslint
```

### Opciones de `newt()`

| Opción | Significado | Por defecto |
|---|---|---|
| `root` | La carpeta de la configuración. Los globs y las carpetas se leen desde ella. | La carpeta de trabajo de ESLint |
| `files` | Globs de los ficheros que revisa. | `['**/*.ts']` |
| `contexts` | `{ folder, uses? }`: la carpeta de los contextos y, si quieres, qué contextos usa cada uno (`{ tasks: [], chat: ['tasks'] }`). Sin `uses`, el `<nombre>.context.ts` de cada contexto lo dice con lo que importa. | ninguno: las reglas de contextos no se aplican |
| `ui` | La carpeta de la UI que comparten las apps del proyecto (`src/ui`): cualquier app puede importarla, y se revisa como `.ts` y `.tsx`. | ninguna |

`uses` debe listar todos los contextos, cada uno con los que usa (`[]` si ninguno), y nunca en ciclo; si no, `newt()` lanza un error al cargar ESLint la configuración.

Todas las reglas son `error`: un aviso no detiene a un agente. Se ignoran `**/dist/**` y `**/node_modules/**`.

:::caution
Si pasas `uses`, lista todos los contextos, también los que no usan ninguno (`[]`). Un contexto que falte o un ciclo hace que no cargue la configuración entera.
:::

### Qué exporta el paquete

| Export | Qué es |
|---|---|
| `newt(options?)` | El preset: un array de configuraciones de ESLint. |
| `plugin` | El plugin de ESLint con las reglas de newt, registrado como `newt`. |
| `parser` | El parser de TypeScript con el que lee el preset, para tus propias configuraciones. |
| `tseslint` | El `typescript-eslint` que trae el paquete. Toma sus configuraciones de aquí: ESLint rechaza dos plugins con el mismo nombre. |
| `STYLE` | Las reglas de estilo de otros plugins que activa el preset: `curly`, `brace-style`, `@stylistic/padded-blocks` y `@stylistic/max-len`. |

## Dónde se aplica cada regla

| Ficheros | Reglas |
|---|---|
| Todos los ficheros revisados | `imports-and-exports`, `use-case-public-methods`, `use-case-params`, `use-case-reads`, `use-case-resolved`, `use-case-batched`, `worker-one-write`, `entity-updated`, `flow-steps`, `route-body-unchecked`, `route-public-rate-limit`, `framework-tables`, `repository-public-methods`, `no-disable` y las reglas de otros plugins |
| Los ficheros de un módulo (`**/modules/<módulo>/**`) | `module-entity`, `module-files`, `module-imports`, `module-index`, `module-names`, `entity-method-params`, `reaction-own-events`, `reaction-queue`, `route-parent`, `contract-imports`, `use-case-files`, `module-transactions` |
| Ficheros en la carpeta de contextos (con `contexts`) | `context-imports`, `published-modules`, `module-place`, `route-context`; `module-imports` para los ficheros fuera de los módulos |
| La app de un contexto (`<context>/app/**/*.{ts,tsx}`, con `contexts`) | `app-files`, `app-imports`, `app-styles`, `app-html`, `app-signal-reads`, `app-size`, `app-components`, `imports-and-exports`, `no-disable` |
| Las páginas de un contexto (`<context>/pages/**/*.{ts,tsx}`, con `contexts`) | `page-files`, `page-composition`, `page-pieces`, `page-signals`, `page-attributes`, `ui-why` y las reglas de todo fichero revisado |

Sin `contexts`, `route-context` se sigue aplicando a los ficheros de los módulos.

## Qué puede importar qué

Esto es lo que permiten las reglas de imports (`context-imports`, `published-modules`, `module-imports`, `contract-imports`), con los contextos `tasks` y `chat` como ejemplo:

```mermaid
flowchart TD
  chat["contexto chat"] -->|"solo si chat.context.ts importa tasks: tasks.context.ts y el index.ts de los módulos que publica"| tasks["contexto tasks"]
  task["módulo task"] -->|"cualquier fichero"| own["ficheros propios de task"]
  task -->|"solo su index.ts, por su carpeta: '../project'"| project["módulo project"]
  contract["task.fields.ts, task.contract.ts"] -->|"solo"| deps["zod, @newt-js/core, attributes/, sus propios campos, import type de la carpeta de otro módulo"]
```

Cada regla se describe en las secciones siguientes.

## Módulos y contextos

### newt/module-files

Un módulo solo tiene sus propios ficheros, con su nombre.

Permitidos en `modules/task/`: `task.module.ts`, `task.ts`, `task.fields.ts`, `task.contract.ts`, `task.repository.ts`, `task.routes.ts`, `task.deps.ts`, `task-options.ts`, `index.ts` (lo que ofrece a los demás), cualquier `*.test.ts`, y las carpetas `events/`, `errors/`, `attributes/`, `services/`, `workers/` (lo que ejecuta con eventos de otros módulos: `task.<use-case>.on.<module>.<event>.ts`, o `task.<use-case>.on.<context>.<module>.<event>.ts` para un evento de otro contexto), `tasks/` (lo que ejecuta a sus horas: `task.<use-case>.ts`) y `clients/` (aquello con lo que habla hacia fuera: `<cliente>/<cliente>-client.ts`, y sus adaptadores en `adapters/<adaptador>/`). El fichero de un evento empieza por el nombre del módulo. La clase que exporta el fichero de un worker o de una tarea programada se llama como él.

```txt
modules/task/helpers.ts                                  mal: no es un fichero de módulo
modules/task/utils/dates.ts                              mal: no es una carpeta de módulo
modules/task/events/completed.ts                         mal: llámalo task-completed.ts
modules/task/task.workers.ts                             mal: un fichero por worker, en workers/
modules/task/workers/add-first-task.ts                   mal: llámalo task.add-first-task.on.project.created.ts
modules/task/workers/task.add-first-task.on.project.created.ts   bien: contiene Task_AddFirstTask_On_Project_Created
modules/task/tasks/task.remind-overdue.ts                bien: contiene Task_RemindOverdue_Task
modules/task/services/due-dates.ts                       bien
```

Por qué: quien abre un módulo sabe dónde está cada cosa.

### newt/module-entity

Un módulo guarda una sola entidad: solo su `<módulo>.ts` declara una clase que extiende `Entity`, y solo una, aunque pase por clases base tuyas.

```ts
// modules/task/task.ts
export class Task extends Entity<typeof TaskFields> {

  /* ... */

}
export class Comment extends Entity<typeof CommentFields> {

  /* ... */

} // mal: una segunda entidad
```

Bien: haz de `comment` un módulo propio (`newt add module tasks/comment`) y guarda su id en la tarea.

Por qué: cada módulo protege una cosa; otra entidad es otro módulo, al que se hace referencia por su id.

### newt/module-imports

Un módulo llega a otro módulo de su contexto solo a través de su API:

- sus casos de uso, a través de la dependencia que conecta [`newt add deps`](/es/reference/cli/add-deps/) (`this.deps.project.get(...)`), y sus eventos a través de esa misma dependencia (el `event(deps)` de un worker devuelve `deps.project.events.created`);
- lo que ofrece su `index.ts`, importado de la carpeta del módulo (`'../project'`): el tipo de su módulo, los tipos de su contrato y de sus eventos, y sus errores tal cual, para distinguir un error conocido con `instanceof` (`newt/module-index` dice qué puede tener).

Todo lo demás es del propio módulo: sus campos, su contrato, su entidad, sus value objects, su repositorio, sus rutas, sus workers y sus servicios.

```ts
// modules/task/task.module.ts
import { Project_Repository } from '../project/project.repository' // mal
import type { ProjectDTO }    from '../project/project.contract'   // mal: por su index.ts
import type { ProjectDTO }    from '../project'                    // bien
import type { Project_Module } from '../project'                   // bien
import { ProjectNotFound }    from '../project'                    // bien
```

El id que un módulo guarda de la entidad de otro, como el `projectId` de una tarea, es un value object propio: `attributes/project-id.ts`, con `class ProjectId extends Uuid`. No es la clase de `project`, así que el módulo le pasa a `project` su valor: `projectId.value`.

Los módulos de un contexto nunca se usan en ciclo: en un `<módulo>.deps.ts`, se señala el import de un módulo que ya usa a este, directamente o a través de otros.

Un fichero que no es de ningún módulo (como el `<contexto>.context.ts` del contexto) puede importar lo que compone, pero de un módulo solo reexporta lo que ofrece su `index.ts`, por su carpeta.

Por qué: a través de la entidad, el repositorio, los campos o el contrato de otro módulo, un módulo leería, escribiría, construiría o validaría sus datos por detrás de sus casos de uso, y un cambio dentro de ese módulo lo rompería.

### newt/module-index

El `index.ts` de un módulo es lo que ofrece a los demás, y solo reexporta, nombre a nombre: los tipos de su `<módulo>.module.ts`, de su `<módulo>.contract.ts` (su DTO, entradas, salidas, filtro y orden) y de sus `events/` (`export type { … }`), y sus `errors/` (`export { … }`), los únicos valores. Nunca `export *`, nunca código propio, y nunca sus campos: un nombre que acaba en `Fields` es lo que su entidad es por dentro, y se rechaza.

```ts
// modules/note/index.ts
export * from './note.contract'                              // mal: nombra cada cosa
export type { NoteFields }    from './note.fields'           // mal: los campos de la entidad
export { NoteNotFound }       from './errors/note-not-found' // bien
export type { Note_Module }   from './note.module'           // bien
export type { NoteDTO }       from './note.contract'         // bien
```

Por qué: un nombre sale solo cuando está escrito aquí, y con los tipos no va código del servidor.

### newt/module-names

Un módulo se llama como su carpeta, en camelCase: el nombre que pasa a `super`, y el principio de los nombres de sus eventos, tareas programadas y límites de peticiones (`static readonly eventName`, `schedules.define`, `rateLimits.define`). Los ficheros de test no se miran.

```ts
// modules/workspace-member/workspace-member.module.ts
super('members', base, deps)                        // mal
super('workspaceMember', base, deps)                // bien
base.rateLimits.define('invites', { limit: 20, windowMs: 60_000 })          // mal
base.rateLimits.define('workspaceMember.invites', { limit: 20, windowMs: 60_000 }) // bien
```

Por qué: sus casos de uso y las colas de sus workers llevan su nombre; escrito a mano, un nombre podría decir otro módulo.

### newt/module-place

Un módulo vive en su contexto: `<contexto>/modules/<módulo>/`, con su `<módulo>.module.ts`. Se señala un fichero bajo `<contexto>/features/`, bajo `<contexto>/module/`, o en una carpeta de `modules/` sin `<carpeta>.module.ts`.

```txt
src/contexts/tasks/features/billing/invoice/invoice.ts   mal: un contexto no tiene features
src/contexts/tasks/module/task/task.ts                   mal: es modules/
src/contexts/tasks/modules/shared/dates.ts               mal: shared no tiene shared.module.ts
src/contexts/tasks/modules/task/task.ts                  bien
```

Por qué: ninguna regla de módulo miraría un fichero en otro sitio, y newt no lo tomaría por uno.

### newt/context-imports

Un contexto importa solo los contextos que dice usar, nunca en ciclo.

Lo que usa un contexto lo dice la opción `uses` o, sin ella, los contextos que importa su `<nombre>.context.ts`, donde se abre con ellos. Un fichero directamente en la carpeta de contextos no pertenece a ninguno: ningún contexto lo importa y él no importa ningún contexto, salvo `contexts.ts`, la lista de los contextos que abre el backend, que importa el `<nombre>.context.ts` de cada uno.

```ts
// src/contexts/chat/modules/message/message.module.ts
import type { Task_Module } from '../../../tasks/modules/task/task.module'
// mal, salvo que chat.context.ts importe tasks
// (o uses diga chat: ['tasks'])
```

Por qué: los contextos dependen unos de otros en un solo sentido, así cada uno se puede leer, probar y mover por separado.

### newt/published-modules

A otro contexto solo se llega por lo que ofrece: su clase, en `<nombre>.context.ts`, y, de los módulos que publica (los campos públicos de esa clase, `public readonly task: Task_Module`), lo que ofrece su `index.ts`, por la carpeta del módulo. [`newt publish`](/es/reference/cli/publish/) publica uno. A qué contextos se puede llegar lo dice `newt/context-imports`.

```ts
// src/contexts/chat/modules/message/message.module.ts
import type { TaskDTO } from '../../../tasks/modules/task/task.contract' // mal: es de tasks
import type { TaskDTO } from '../../../tasks/modules/task'               // bien, si tasks publica task
import type { Tasks_Context } from '../../../tasks/tasks.context'        // bien
```

Por qué: un contexto decide qué pueden usar de él los demás, y deja libre de cambiar el resto.

### newt/contract-imports

El `<módulo>.fields.ts` y el `<módulo>.contract.ts` de un módulo importan solo `zod`, `@newt-js/core` (su raíz, no la entrada de un adaptador), los value objects del propio módulo (`attributes/`), el contrato además sus propios campos, y los tipos de los DTOs de otros módulos (`import type` de la carpeta del módulo, su `index.ts`).

```ts
// modules/task/task.contract.ts
import { Task }            from './task'                      // mal
import { ProjectDTO }      from '../project'                  // mal: solo tipos
import type { ProjectDTO } from '../project'                  // bien
import { Priority }        from './attributes/priority'    // bien
import { ProjectId }       from './attributes/project-id'  // bien: propio de task
import { TaskFields }      from './task.fields'            // bien: sus propios campos
```

Qué se puede importar de otro módulo lo dice `newt/module-imports`, así que un fichero suyo que no sea su `index.ts` se señala allí.

Por qué: los campos dicen qué es la entidad, y el contrato lo que cruza el módulo; ninguno dice cómo funciona el módulo.

## Casos de uso

### newt/use-case-public-methods

En un `*.module.ts`, cada método público de una clase que extiende `Module` lleva `@UseCase()`. También se rechaza una función pública en un campo o en un parámetro público del constructor.

```ts
async archive(input: TaskArchiveInput) { /* ... */ } // mal
@UseCase()
async archive(input: TaskArchiveInput) { /* ... */ } // bien
private toRow(task: Task) { /* ... */ }            // bien: privado
```

Por qué: `@UseCase` es lo que ejecuta un método como caso de uso (regla de escritura, reintento ante conflicto, traza).

### newt/use-case-params

Los parámetros de un caso de uso son atributos (un value object, o un único atributo como un id en un `string` o `number` sin más) o tipos del contrato del módulo, y cada parámetro con tipo de entrada se valida con ese schema.

Se rechazan: un parámetro sin tipo, `unknown` o `any`, un tipo objeto escrito en el sitio y un parámetro con tipo de entrada (`z.input<typeof XInput>`) que nada valida con `XInput.parse` (en el caso de uso o en un método privado al que se lo pasa).

```ts
@UseCase()
async completeTask(input: { id: string }) { /* ... */ } // mal: objeto escrito en el sitio

@UseCase()
async completeTask(input: TaskCompleteTaskInput): Promise<TaskDTO> {
  const { id } = TaskCompleteTaskInput.parse(input) // bien
  // ...
}
```

Por qué: un tipo no comprueba nada en ejecución; el schema sí.

### newt/use-case-reads

En un `*.module.ts`, `find`, `paginate` y `count` leen por criterios y `get` por id, nunca por texto; `count` recibe exactamente `(criteria)`, y `search` exactamente `(text, page)`.

```ts
async find(text: SearchText) { /* ... */ }                      // mal
async search(text: SearchText, page: PageRequest) { /* ... */ } // bien
```

Por qué: todos los módulos leen de las mismas cinco formas: `find(criteria, sort?)`, `get(id)`, `paginate(criteria, page, sort?)`, `count(criteria)`, `search(text, page)`.

### newt/use-case-resolved

Lo que devuelve un caso de uso no tiene ningún id que guarde de otra entidad: en lugar de `projectId` (un id que es un value object, con su valor marcado con su clase), la entidad que nombra, `project`. Mira dentro de listas, páginas y las entidades resueltas en ellas. Un id del mismo tipo que su entidad (el `parentId` de una tarea) y un `string` a secas (un id de otro sistema) no son referencias. Necesita el programa que construye typescript-eslint.

```ts
@UseCase()
async get(id: string): Promise<OrderRow> { /* ... */ } // mal: devuelve customerId y lines[].productId

@UseCase()
async get(id: string): Promise<OrderDTO> {
  // ...
  return order.toDTO() // bien: customer y lines[].product
}
```

Por qué: un módulo enseña sus entidades, nunca lo que guarda de ellas. Ver [Referencias a otros módulos](/es/concepts/use-cases/#referencias-a-otros-módulos).

### newt/use-case-batched

En un `*.module.ts`, una llamada a un caso de uso de otro módulo (`this.deps.<módulo>.<caso de uso>(…)`) nunca está dentro de un bucle (`for`, `for…of`, `while`…) ni de un callback que una lista ejecuta una vez por elemento (`map`, `flatMap`, `forEach`, `filter`, `reduce`, `some`, `every`, `find`…). La lista que lee un `for…of` se ejecuta una vez, y está permitida.

```ts
const lines = await Promise.all(input.lines.map(async line => ({
  product: await this.deps.catalog.product.get(line.productId), // mal: una llamada por línea
  quantity: line.quantity,
})))

const products = await this.deps.catalog.product.find({ field: 'id', op: 'in', value: input.lines.map(line => line.productId) })
const lines = input.lines.map(line => ({ product: referenced(products, line.productId, 'product'), quantity: line.quantity })) // bien: una llamada
```

Por qué: cada llamada a otro módulo es una consulta, o una petición cuando vive en otro sitio. Una por elemento hace que una lista tarde tanto como larga sea (N+1). Ver [Referencias a otros módulos](/es/concepts/use-cases/#referencias-a-otros-módulos).

### newt/use-case-files

Lo que un módulo hace con sus ficheros lo hacen casos de uso con nombre fijo: `uploadUrl` lo llama `uploadStart`, `verifyUpload` lo llama `uploadConfirm`, `signedUrl` lo llama `downloadUrl`, cada uno un método del propio módulo. Y cada uno de esos casos de uso hace su llamada. Un prefijo distingue varios tipos de fichero (`avatarUploadStart`).

```ts
@UseCase()
async attach(input: DocumentAttachInput) {
  await this.files.uploadUrl(/* ... */) // mal: llámalo desde uploadStart
}
```

Por qué: todos los módulos se leen igual, y una subida nunca se confirma sin verificarla.

### newt/worker-one-write

Un caso de uso que ejecuta un worker o una tarea programada (leído de los nombres de los ficheros del módulo en `workers/` y `tasks/`: `link.send-email.on.user.created.ts` ejecuta `sendEmail`) escribe una vez, y al final: en su `*.module.ts`, tras la sentencia que escribe (un `persist`, o un método de la clase que lo llama) no va nada salvo un `return` de lo que ya hay, y ninguna escritura va dentro de un bucle.

```ts
// modules/link/workers/link.send-email.on.user.created.ts ejecuta sendEmail

@UseCase()
async sendEmail(id: string): Promise<void> {
  const link = Link.create(id)
  await this.repository.persist(link)
  await sendEmail(link) // mal: si falla, nunca se reintenta
}

@UseCase()
async sendEmail(id: string): Promise<void> {
  const link = Link.create(id)
  await sendEmail(link)
  await this.repository.persist(link) // bien: la escritura va la última
}
```

Una lista se guarda con un solo `persist([…])`. Una segunda escritura es un segundo worker.

Por qué: la primera escritura da por recibido el evento del worker, así que lo que falle después nunca se reintenta.

## Entidad, repositorio, rutas y reacciones

### newt/entity-method-params

En el `<módulo>.ts` de un módulo, ningún método no privado de la entidad recibe un tipo del contrato (un nombre que acaba en `DTO` o `Input`) ni un tipo `…Props`. Recibe el objeto que necesita, escrito en el sitio; un campo suyo puede ser un DTO. Con dos campos o más, cada uno va en su línea (`--fix` los pone así). El constructor y `fromDTO` son la excepción.

```ts
static create(input: TaskCreateInput): Task { /* ... */ }        // mal
static create(props: TaskCreateProps): Task { /* ... */ }      // mal

static create(props: { name: string }): Task { /* ... */ }  // bien
```

Por qué: la entidad habla con sus propias palabras, así un cambio en el contrato de la API no la cambia.

### newt/entity-updated

Un método de una entidad que llama a `this.change(…)` también registra su evento `<Entidad>_Updated`, `this.trackEvent(new <Entidad>_Updated(…))`, además de cualquier evento que nombre lo que cambió.

```ts
rename(props: { name: string }): void {
  this.change({ name: props.name }) // mal: no registra Note_Updated
}

rename(props: { name: string }): void {
  this.change({ name: props.name })
  this.trackEvent(new Note_Updated(this.data)) // bien
}
```

`newt add event <contexto>/<módulo> updated` escribe el evento.

Por qué: quien quiere saber de cada cambio de una entidad escucha un solo evento.

### newt/repository-public-methods

Una clase que extiende `Repository` (o `BaseRepository`) no declara métodos públicos ni sobrescribe ninguno: `persist`, `find`, `count`, `paginate` y `purge` es todo lo que tiene. Solo dice cómo se leen y escriben las filas, en los protegidos `toEntity`, `toRow` y `toChanges`.

```ts
export class Task_Repository extends Repository<Task> {

  async findOverdue() { /* ... */ }                           // mal
  protected toEntity(row: ResolvedRow<Task>): Task { // bien
    return Task.fromDTO(row)
  }

}
```

Por qué: las decisiones viven en los casos de uso y en las entidades, no en el repositorio.

### newt/route-context

Ninguna ruta que registra un contexto, en su router o en un grupo de él, empieza por el nombre del contexto: el router ya pone `/<contexto>/api` delante de cada ruta. Una ruta que empieza por el plural de su propio módulo sí vale: en el contexto `tasks`, el módulo `task` responde en `/tasks/api/tasks`.

```ts
// src/contexts/tasks/modules/task/task.routes.ts
router.get('/tasks/tasks/:id', handle) // mal: responde en /tasks/api/tasks/tasks/:id
router.get('/tasks/:id', handle)       // bien: responde en /tasks/api/tasks/:id
router.group('/reports', { middleware }).get('/overdue', handle) // bien
```

Las rutas se leen a través de constantes, plantillas y el prefijo de un grupo. Una ruta que la regla no puede leer se deja pasar. Los ficheros de test no se revisan.

Por qué: el prefijo del contexto ya separa dos contextos, así que su nombre en la ruta solo lo repetiría.

### newt/route-parent

En un `*.routes.ts`, ninguna ruta ni grupo escribe el camino de una cosa de otro módulo: cuelga del grupo que ese módulo expone.

```ts
// src/contexts/notes/modules/note/note.routes.ts
router.get('/folders/:folderId/notes', handle)  // mal: escribe el camino de folder
deps.folder.routes.one.get('/notes', handle)    // bien
```

El camino de un módulo es su nombre en plural. Uno que está en otro plural se deja pasar.

Por qué: el camino de un módulo se escribe una vez, en él. Si se mueve, o su grupo pasa a comprobar algo, lo que cuelga de él va detrás. Ver [Recursos anidados](/es/concepts/services-and-deps/#recursos-anidados).

### newt/route-body-unchecked

En un `*.routes.ts`, el cuerpo de la petición nunca recibe un tipo antes de que algo lo valide: nada de `await request.json() as X`, `<X>` o `const body: X = await request.json()`.

```ts
router.post('/tasks', async request =>
  Response.json(
    await tasks.create((await request.json()) as TaskCreateInput),
  ),
) // mal

router.post('/tasks', async request =>
  Response.json(await tasks.create(await bodyOf(request)), {
    status: 201,
  }),
) // bien
```

Por qué: el caso de uso valida el cuerpo con su schema; un cast escondería que falta esa validación.

### newt/route-public-rate-limit

En un `*.routes.ts`, una ruta pública que escribe (`post`, `put`, `patch`, `delete`) lleva un `rateLimit` entre sus opciones. Un `get` solo lee. Las opciones que la regla no ve (una variable de otro fichero, un spread) se dejan estar.

```ts
router.post('/shared-notes', handler, { public: true }) // mal

const tries = rateLimits.define('note.shares', { limit: 20, windowMs: 60_000 })
router.post('/shared-notes', handler, { public: true, rateLimit: { limit: tries, by: 'ip' } }) // bien
```

Por qué: cualquiera la puede llamar sin sesión, y cada llamada escribe: sin límite, un script llena la base de datos o prueba contraseñas a placer.

### newt/reaction-queue

La cola de una suscripción es `<módulo>.<casoDeUso>_on_<módulo>.<evento>`. En los ficheros de un módulo, empieza por ese módulo, su callback llama a ese caso de uso del módulo y acaba con el evento al que se suscribe. `Module.on` se llama sobre el módulo en cuyos ficheros está.

```ts
// modules/notification/notification.module.ts
deps.task.events.completed.subscribe(
  c => notifications.notifyAssignee({ taskId: c.id }),
  { strategy: 'handler', queue: 'project.notify_on_task.completed' },
) // mal

readonly notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed() // bien
```

Por qué: el nombre de la cola dice quién reacciona a qué, y no puede mentir. La cola de un worker se nombra por ti, a partir de su clase.

### newt/reaction-own-events

Un módulo nunca reacciona a sus propios eventos: ni con un worker sobre uno de ellos, ni con `on`, ni con el `subscribe` de un handler que llama a uno de sus casos de uso. Sus tareas programadas no son eventos suyos: `tasks/task.purge.ts` está bien.

```txt
modules/task/workers/task.count-done.on.task.completed.ts      mal
```

```ts
// modules/task/task.module.ts
await this.repository.persist(task, {
  defer: [this.flow(this.countDone, { projectId }, { key: `project:${projectId}` })],
}) // bien
```

Por qué: los eventos de un módulo son para los otros módulos. Lo que su propio guardado debe hacer además se dice en ese guardado, como un [flujo](/es/concepts/flows/) cuyos pasos son casos de uso: guardado con el guardado, ejecutado en orden, cada paso una vez.

### newt/flow-steps

En un método `@Flow()` de un `*.module.ts`, `this.deps`, `this.repository` y `this.base` solo se usan dentro de un paso; cada paso se nombra con un string, una sola vez; y ningún paso va dentro de otro.

```ts
@Flow()
private async countDone(step: Step, { projectId }: { projectId: string }): Promise<void> {
  const done = await this.repository.count({ projectId, state: 'done' })      // mal: entre pasos
  await step('project', () => this.deps.project.setDone({ id: projectId, done }))
}

@Flow()
private async countDone(step: Step, { projectId }: { projectId: string }): Promise<void> {
  const done = await step('count', () => this.repository.count({ projectId, state: 'done' }))
  await step('project', () => this.deps.project.setDone({ id: projectId, done })) // bien
}
```

Por qué: un flujo que se reanuda vuelve a ejecutar su método desde el principio, y solo un paso devuelve lo que dio. Una lectura entre pasos podría ver otra cosa la segunda vez; un paso se guarda por su nombre, así que dos con el mismo nombre mezclarían sus resultados.

### newt/module-transactions

Un módulo nunca abre una transacción con el `transactions` de su base: escribe con el `persist` de su repositorio. Un campo tuyo llamado `transactions` (por ejemplo, un repositorio) no cuenta; la regla los distingue por el tipo.

```ts
await base.transactions.run(async () => { /* ... */ })       // mal
await this.tasks.persist(task)                               // bien
```

Por qué: `persist` ejecuta la transacción, comprueba la regla de escritura y publica los eventos.

### newt/framework-tables

Ningún código nombra una tabla que empiece por `newt_`, ni en `records('…')`, ni como tabla de un repositorio, ni en SQL (tras `FROM`, `INTO`, `UPDATE`, `JOIN`, `TABLE` u `ON`).

```ts
base.database.records('newt_job')            // mal
super(base, 'newt_job', { scope: 'none' })  // mal
db.query('SELECT * FROM newt_job')           // mal
super(base, 'task', { scope: 'none' })      // bien
```

Por qué: las tablas `newt_…` son de newt (jobs, ejecuciones de tareas programadas, claves de idempotencia, migraciones aplicadas) y pueden cambiar en cualquier versión.

## La app de un contexto

Con `contexts`, estas reglas revisan cada app bajo `<context>/app/` (`.ts` y `.tsx`), hecha con `@newt-js/client` y `@newt-js/react` y los componentes que eligió el proyecto: mira [Servir una app](/es/guides/app/#hazla-con-los-paquetes-de-newt). Fuera de los `components/ui/` de la propia app, una app compone y nunca da estilos.

### newt/app-files

Cada cosa en su sitio. En la raíz: `main.tsx`, `app.tsx`, `app.routes.tsx`, `base.ts` y las carpetas `components/`, `services/`, `guards/`, `pages/` y `features/`. `components/` tiene `ui/` (lo que tiene aspecto propio), `blocks/` (piezas que se reutilizan en varias pantallas) y `layouts/` (las estructuras de las pantallas). En `features/`, `pages/`, `services/` y cada una de esas, una carpeta por pieza; cada fichero y carpeta dentro se llama como la carpeta en la que está, y cada componente tiene su propia carpeta. `components/ui/` no importa ninguna de las otras; `blocks/` y `layouts/` solo importan `ui/`. `pages/` no tiene `*.service.ts`, `*.state.ts` ni `*.api.ts`. Solo un fichero de api (`*.api.ts`) y `main.tsx` importan `Requester`. Una feature no importa otra feature, y desde fuera solo se llega a ella con `lazy(() => import(…))`.

```txt
features/clients/clients-list.tsx               mal: un componente suelto junto a su feature
features/clients/clients-list/clients-list.tsx  bien
```

Por qué: nadie tiene que adivinar dónde está algo, y una feature solo se descarga cuando se abre.

### newt/app-imports

Una app importa sus propios ficheros, la UI compartida del proyecto (`ui`) y solo tipos de los módulos de su contexto (su `index.ts`) y de newt. Nunca código del servidor: `bun`, `bun:*` y los módulos de Node, solo como tipos.

```tsx
import { TaskNotFound } from '../../modules/task'   // mal
import type { TaskDTO } from '../../modules/task'   // bien
```

Por qué: el código del servidor nunca debe llegar al navegador.

### newt/app-styles

Fuera de `components/ui/`: ni `className`, ni `class`, ni `style`, tampoco dentro de un objeto `attributes` que se pase a un componente; ni `<style>`; ni `cn`, `class-variance-authority`, `tailwind-merge` o `clsx`; y ninguna hoja de estilos salvo el tema que importa `main.tsx`.

```tsx
<View className="toolbar" gap={2} />   // mal
<View direction="row" gap={2} />       // bien: las props del propio componente
```

Por qué: todas las pantallas se ven igual cuando ninguna da estilos.

### newt/app-html

Fuera de `components/ui/`, ningún elemento propio del navegador (`div`, `h1`, `p`…): una caja, un título y un texto son componentes del proyecto.

Por qué: los componentes llevan el aspecto, el espaciado y la accesibilidad; un `div` desnudo no lleva nada.

### newt/app-signal-reads

Un componente lee un signal con `useValue`, nunca su `.value` mientras pinta. En un handler o un efecto `.value` está bien. Con tipos, solo cuenta el `.value` de un signal.

```tsx
const items = clients.list.items.value            // mal: nunca repinta
const items = useValue(clients.list.items)        // bien
```

Por qué: `.value` leído al pintar da el valor una vez, y el componente no vuelve a pintarse cuando cambia.

### newt/app-size

Una pieza que crece se parte: un fichero de componente en 100 líneas como mucho, su JSX anidado 4 niveles, un componente con 1 `useService` y 3 `useValue`; un servicio en 150 líneas como mucho, 7 métodos públicos y 3 `inject()`. Las líneas en blanco no cuentan.

Por qué: una pieza que hace una sola cosa se lee, se prueba y se cambia por sí sola.

### newt/app-components

Un componente con aspecto propio, en `components/ui/`, dice en su comentario de documentación, en una línea `Why: …`, por qué ningún componente del proyecto lo compone.

```tsx
/**
 * The map of the open sessions.
 * Why: none of the project's components is a map.
 */
export function SessionsMap() { … }
```

Por qué: un componente con aspecto propio es el último recurso, hecho con la aprobación de una persona, y el motivo queda donde lo lee la siguiente persona. `blocks/` y `layouts/` solo componen, y no lo necesitan.

## Las páginas de un contexto

Con `contexts`, estas reglas revisan las páginas que un contexto pinta en el servidor, bajo `<context>/pages/` (`.ts` y `.tsx`), hechas con `newt add page`, `newt add region`, `newt add action`, `newt add dialog` y `newt add form`. El camino de app del sitio de un contexto tiene sus páginas o una app, nunca las dos cosas.

| Regla | Qué pide |
|---|---|
| `newt/page-files` | Cada fichero por su nombre: `<context>.pages.ts` (su `register<Context>Pages`); una página es una carpeta, con su `<página>.page.tsx` (su `…Page`) y `<página>.page.routes.ts` (su `register<Page>Page`); cada pieza, una carpeta con su nombre y sus piezas dentro: `<nombre>.region.tsx` (una `…Region`, con el nombre de su fichero), `<nombre>.dialog.tsx` (su `…Dialog`), `<nombre>.form.tsx` (su `…Form`) y `<nombre>.tsx`; `<nombre>.action.ts` (una `…Action`, con el nombre de su fichero) junto a lo que la envía; en `components/`, `ui/<nombre>/<nombre>.tsx`, `blocks/<nombre>.tsx` y `layouts/<nombre>.tsx`. Cada uno importa lo que tiene debajo, lo que tiene una carpeta por encima y `components/`, nunca lo de dentro de otra rama. Cada `.tsx` empieza con `/** @jsxImportSource @newt-js/html */`, así que su JSX es HTML sean como sean los demás `.tsx` del backend (`--fix` lo escribe). |
| `newt/page-composition` | Una página se compone de los componentes del kit y de los del propio contexto: sin HTML ni estilos propios. |
| `newt/page-pieces` | Un componente no lee datos, una acción llama a un caso de uso, una página y una región no cambian nada. |
| `newt/page-signals` | Las señales se nombran desde su esquema, con `set()`, `signal()` y `field()`, nunca a mano. |
| `newt/page-attributes` | HTML y Datastar, no React: los atributos de HTML, `on()` para los eventos, claves en kebab-case. |
| `newt/ui-why` | Un componente de `components/ui/<nombre>/` dice en una línea `Why: …` por qué no basta el kit, y su `.css` solo lee las variables `--ui-*` del kit. |

## Estilo

### newt/imports-and-exports

Primero van los imports y después los exports de otros ficheros, todos juntos al principio del fichero. Los paquetes van antes que los alias de los `paths` del tsconfig, y estos antes que los ficheros locales, cada grupo separado del siguiente por una línea de guiones; los ficheros locales van del más lejano (`../../x`) al más cercano (`./x`). Cada línea importa un solo nombre, entre llaves, y las líneas van ordenadas y alineadas en `from`. Un import por defecto se escribe `{ default as nombre }`, y un tipo se importa con `import type`. Se rechaza `import * as`: nombra lo que toma.

```ts
// mal
import { Task, type TaskDTO } from './task'
import { z } from 'zod'

// bien
import { z }            from 'zod'
// --------------------------------------------------------
import { Task }         from './task'
import type { TaskDTO } from './task'
```

Se corrige sola, salvo cuando hay un comentario entre los imports, otro código entre ellos, o una línea importa `* as`. El CLI escribe así sus ficheros.

Por qué: con un nombre por línea, añadir o quitar un import cambia una sola línea, y todos los ficheros se leen igual.

## La disciplina del propio lint

### newt/no-disable

Ningún comentario desactiva, para un tramo de código, una regla `newt/…` o una que active el preset, ni la cambia. Se puede eximir una sola línea con `eslint-disable-next-line` o `eslint-disable-line` si el comentario nombra la regla y da un motivo tras `--`.

```ts
/* eslint-disable newt/module-imports */ // mal
/* eslint newt/module-imports: "off" */ // mal
// eslint-disable-next-line curly // mal: sin motivo
// eslint-disable-next-line       // mal: no nombra regla
// eslint-disable-next-line curly -- generated by a tool, no braces
if (a) b() // bien
```

Un `/* eslint-disable */` a secas también se señala: el procesador del preset impide que silencie esta regla.

Por qué: un agente que no consigue que el código pase haría pasar el lint en su lugar.

## De otros plugins

| Regla | Exige |
|---|---|
| `@typescript-eslint/no-floating-promises` | Cada promesa se espera o se gestiona. |
| `@typescript-eslint/no-misused-promises` | Ninguna función async donde nadie la espera (un `setInterval`, un evento, un `forEach`). |
| `curly` (`all`) | Todo `if`, `else` y bucle lleva llaves. Se corrige sola. |
| `brace-style` (`1tbs`, sin una sola línea) | Cada cuerpo va en sus propias líneas. Se corrige sola. |
| `@stylistic/padded-blocks` (clases) | Una clase lleva una línea en blanco por dentro, tras su `{` y antes de su `}`. Se corrige sola. |
| `@stylistic/max-len` (160) | Ninguna línea pasa de 160 caracteres, tampoco los strings, salvo las que llevan una URL o una expresión regular, o un import (alineado en `from` por `newt/imports-and-exports`). No se corrige sola: parte la línea. |

:::tip
`bun run lint --fix` corrige por ti los errores de `curly`, `brace-style`, `padded-blocks` e `imports-and-exports`.
:::

El preset también fija `reportUnusedDisableDirectives: 'error'`: un comentario de desactivación que no desactiva nada es un error.
