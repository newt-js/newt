---
title: Construir páginas
description: Construye las pantallas de un contexto como páginas que pinta el backend, con Datastar, paso a paso.
sidebar:
  order: 4
---

Esta guía construye las pantallas de tareas de Newthub como páginas: una lista en la que puedes buscar y filtrar, un diálogo que crea una tarea, un botón que completa una, una página por tarea, y todo en vivo en cada navegador que lo muestra. Cada paso añade una pieza. Para el modelo que hay detrás, lee antes [Páginas](/es/concepts/pages/).

Necesitas un contexto con un módulo que leer y cambiar. Aquí es `tasks`, con su módulo `task` y estos casos de uso: `find`, `paginate`, `count`, `get`, `create` y `completeTask`. Su filtro, `TaskFilter`, acepta `id` con `eq`, `name` con `icontains` y `priority` con `eq`.

## 1. Añade la primera página

```sh
newt add page tasks/task-list --path /tasks
bun install
```

La primera página de un backend hace, una vez, lo que necesita toda página:

- `package.json` añade `@newt-js/html`, el JSX que escribe HTML, y `@newt-js/ui-basecoat`, el kit de componentes.
- `tsconfig.json` compila JSX y toma los `.tsx`.
- `pages/tasks.pages.ts` registra cada página del contexto en su camino.
- `tasks.context.ts` abre las páginas una vez hecho el contexto, y se las da a su base:

```ts title="src/contexts/tasks/tasks.context.ts"
const PAGES_FOLDER = join(import.meta.dir, 'pages')

// … in open(), once the context is made:
const pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
registerTasksPages(pages)
context.base.pages = pages
```

| `pagesAt` recibe | Para qué |
|---|---|
| `PAGES_FOLDER` | La carpeta de las páginas: newt sirve el CSS de su `components/ui/` después del del kit. |
| `context.base.site.app` | El prefijo de cada página: el camino de app del sitio, `''` en la raíz. |
| `ui` | El kit: sus componentes y su hoja de estilos. |
| `context` | De dónde sacan sus `modules` las regiones, las acciones y los guards. |
| `authenticate` | Quién pide, tal como lo conoce la API del contexto: las páginas se ejecutan como él, y los guards lo ven como `actor`. |

Arranca el backend y abre `/tasks`: la página está ahí, con una tarjeta que dice su título.

:::note[Aquí JSX es HTML]
Cada `.tsx` de las páginas empieza con `/** @jsxImportSource @newt-js/html */`. Su JSX es una función que devuelve HTML como string, nunca React. Un componente se llama una vez, en el servidor, y ya está.
:::

## 2. Decide quién la ve

Una página que pueda abrir cualquiera es rara. Un guard es un middleware del router de las páginas: recibe lo que recibe una página, y no responde nada para dejar pasar la petición, o una `Response` para pararla.

```ts title="src/contexts/tasks/pages/signed-in.ts"
export const signedIn = guard(({ actor, request }) => {
  if (actor) {
    return undefined
  }
  const back = encodeURIComponent(new URL(request.url).pathname)
  return Response.redirect(`/sign-in?return_to=${back}`, 302)
})
```

Pon todas las páginas detrás de él con un grupo:

```ts title="src/contexts/tasks/pages/tasks.pages.ts"
export function registerTasksPages(router: HttpRouter): void {
  const app = router.group('', { middleware: signedIn })
  registerTaskListPage(app.group('/tasks'))
}
```

El guard cubre cada página, sus regiones y sus acciones, y el stream en vivo de la página. Cuando responde una redirección a algo que pidió Datastar, una región o una acción, newt hace que el navegador vuelva a cargar la página, y el guard lo manda desde ahí.

## 3. Dónde va cada pieza

Una página es una carpeta. Cada pieza que pinta es una carpeta dentro de ella, con su nombre, y sus propias piezas dentro.

```txt
src/contexts/tasks/pages/
├── tasks.pages.ts                      each page, at its path, behind its guard
├── signed-in.ts                        the guard
├── task-list/                          the page at /tasks
│   ├── task-list.page.tsx              TaskListPage
│   ├── task-list.page.routes.ts        registerTaskListPage
│   ├── task-counts/
│   │   └── task-counts.region.tsx      "12 tasks · 3 high"
│   ├── task-rows/
│   │   ├── task-rows.region.tsx        the rows of the table
│   │   ├── task-row/task-row.tsx       one row
│   │   └── empty-rows/empty-rows.tsx   "No tasks yet"
│   └── create-task/
│       ├── create-task.dialog.tsx      the dialog
│       └── create-task.action.ts       what creates the task
├── task-detail/                        the page at /tasks/:taskId
│   ├── task-detail.page.tsx
│   ├── task-detail.page.routes.ts
│   ├── complete-task.action.ts         sent by this page and by a row of the list
│   └── task-sheet/task-sheet.region.tsx
└── components/
    └── ui/<name>/<name>.tsx + .css     what the kit lacks, made once
```

Tres reglas, que comprueba el lint:

- **Una pieza, un fichero**, en una carpeta con su nombre. El sufijo dice qué es: `.page.tsx`, `.page.routes.ts`, `.region.tsx`, `.action.ts`, `.dialog.tsx`, `.form.tsx`.
- **Importa hacia abajo**: lo que hay dentro de tu carpeta, lo que guardan las carpetas por encima de ella y `components/`. Nunca lo que hay dentro de una rama hermana.
- Lo que usan dos ramas sube a la carpeta que comparten, o va a `components/`.

## 4. Compón la página

Una página pinta su documento entero y coloca lo que la compone. No lee datos: lo hacen sus regiones.

```tsx title="src/contexts/tasks/pages/task-list/task-list.page.tsx"
/** @jsxImportSource @newt-js/html */
import { page }     from '@newt-js/core/http'
import { Document } from '@newt-js/html'
import { Card }     from '@newt-js/ui-basecoat'
import { Page }     from '@newt-js/ui-basecoat'
import { Table }    from '@newt-js/ui-basecoat'

export const TaskListPage = page(({ stylesheet, datastar, live }) => (
  <Document lang="en" title="Newthub" stylesheet={stylesheet} datastar={datastar} live={live}>
    <Page width="lg">
      <Card title="Tasks">
        <Table head={['Name', 'Priority', '']}>
          {/* the rows come next */}
        </Table>
      </Card>
    </Page>
  </Document>
))
```

Lo que te da `page` va a `<Document>` tal cual: `stylesheet` es el CSS del kit y el tuyo, `datastar` es el script de Datastar que sirve newt, y `live` es el stream en vivo de la página, que el documento abre al cargar.

Una página no escribe HTML ni CSS propios: compone el kit, `Page`, `Card`, `Stack`, `Inline`, `Grid`, `Table`, `Field`, `Input`, `Select`, `Switch`, `Tabs`, `Link`, `Avatar`, `EmptyState`, `Time`, `Button`, `Badge`, `Dialog`, `Heading` y `Text`.

## 5. Muestra datos con una región

```sh
newt add region tasks/task-list/task-rows --path /rows
```

Una región lee sus módulos en `render` y pinta lo que ha leído. Su primer argumento son sus señales, parseadas con su schema; el segundo le da `modules`, `params`, `actor`, `request` y, cuando se pinta sola, `key`.

```tsx title="src/contexts/tasks/pages/task-list/task-rows/task-rows.region.tsx"
export const TaskRowsRegion = region('task-rows', {
  signals: z.object({}),
  render: async (_signals, { modules: { task } }: RegionProps<{ task: Task_Module }>) => {
    const { items } = await task.paginate({}, { size: 50 })
    return <TableBody>{items.map(each => <TaskRow task={each} />)}</TableBody>
  },
})
```

El comando registró su GET, bajo el camino de su página:

```ts title="src/contexts/tasks/pages/task-list/task-list.page.routes.ts"
export function registerTaskListPage<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', TaskListPage)            // GET /tasks
  page.get('/rows', TaskRowsRegion)     // GET /tasks/rows
}
```

Colócala en la página como un componente. Su `render` pinta un elemento, `<TableBody>`, y newt le da como id el nombre de la región, `<tbody id="task-rows">`: eso es lo que se sustituye cuando se vuelve a pintar.

```tsx
<Table head={['Name', 'Priority', '']}>
  <TaskRowsRegion />
</Table>
```

Una fila es un componente: entran props, sale HTML. No lee nada ni espera nada.

```tsx title="src/contexts/tasks/pages/task-list/task-rows/task-row/task-row.tsx"
export function TaskRow({ task }: { task: TaskDTO }) {
  return (
    <Row>
      <Cell><Link href={`/tasks/${task.id}`}>{task.name}</Link></Cell>
      <Cell><Badge variant="outline">{task.priority}</Badge></Cell>
      <Cell />
    </Row>
  )
}
```

Un enlace es un string con el camino entero de la página, con el camino de app de su sitio dentro. Nada lo comprueba al compilar: un test que lo abre descubre una página movida o desaparecida.

## 6. Deja filtrar a la persona: señales

Dale señales a la región con un schema: lo que el navegador guarda y envía.

```tsx title="task-rows.region.tsx"
const Signals = z.object({
  search: z.string().trim().max(200).default(''),
  priority: z.enum(['', 'low', 'normal', 'high']).catch(''),
})

export const TaskRowsRegion = region('task-rows', {
  signals: Signals,
  url: ['search', 'priority'],
  render: async ({ search, priority }, { modules: { task } }: RegionProps<{ task: Task_Module }>) => {
    const { items } = await task.paginate(filterOf(search, priority), { size: 50 })
    return <TableBody>{items.map(each => <TaskRow task={each} />)}</TableBody>
  },
})

function filterOf(search: string, priority: z.output<typeof Signals>['priority']): TaskFilter {
  const and: Extract<TaskFilter, { and: unknown }>['and'] = []
  if (search) {
    and.push({ field: 'name', op: 'icontains', value: search })
  }
  if (priority) {
    and.push({ field: 'priority', op: 'eq', value: priority })
  }
  return and.length > 0 ? { and } : {}
}
```

Las señales de una región son las de la página, por sus nombres: la página tiene ahora `$search` y `$priority`, con sus valores por defecto. Ata controles a ellas con `field`, y vuelve a pedir la región con `refresh`:

```tsx title="task-list.page.tsx"
<Tabs
  bind={field(TaskRowsRegion, 'priority')}
  label="Priority"
  items={[['', 'All'], ['high', 'High'], ['normal', 'Normal'], ['low', 'Low']]}
  then={refresh(TaskRowsRegion)}
/>
<Input
  type="search"
  bind={field(TaskRowsRegion, 'search')}
  label="Search tasks by name"
  {...on('input', refresh(TaskRowsRegion), { debounce: '300ms' })}
/>
```

Esto es lo que recibe el navegador:

```html
<input class="input" type="search" data-bind="search"
  data-on:input__debounce.300ms="@get('/tasks/rows?' + …)">
```

`field(TaskRowsRegion, 'serch')` no compila. `data-bind="serch"` compilaría, y fallaría en silencio en el navegador: por eso nunca escribes a mano los atributos de Datastar.

Las señales que envía Datastar y no parsean responden 400. `url: ['search', 'priority']` las guarda en la URL de la página, `/tasks?priority=high&search=report`, para que un enlace muestre lo que vio quien lo envió. Llegan de la URL como texto, así que su schema acepta strings: `z.enum(['', 'high'])`, nunca un booleano. Una que no parsea se deja fuera, y la página se pinta como si no estuviera.

## 7. Cambia datos con una acción

```sh
newt add action tasks/task-detail/complete-task --calls task.completeTask --path /complete
```

Una acción parsea su input con un schema, el del propio módulo cuando puede, y llama a un caso de uso:

```ts title="src/contexts/tasks/pages/task-detail/complete-task.action.ts"
export const CompleteTaskAction = action('complete-task', {
  input: z.object({ taskId: TaskFields.shape.id }),
  run: ({ taskId }, { modules: { task } }: ActionProps<{ task: Task_Module }>) => task.completeTask({ id: taskId }),
})
```

Su input viene de tres sitios, parseados juntos:

1. Las señales de su formulario, bajo su nombre: `$completeTask.*`, si tiene formulario.
2. Lo que envía `post(action, { input })`, tal como lo pintó la página.
3. Los `:params` de su camino, por sus nombres. Ganan al resto: la URL es el único sitio del que vienen.

Registrada en `/tasks/:taskId/complete`, su `taskId` viene del camino. Envíala desde un botón con `post`. En su propia página, los params del camino se rellenan solos; desde otra página, di cuáles:

```tsx
// In /tasks/:taskId
<Button {...on('click', post(CompleteTaskAction))}>Complete</Button>

// In a row of /tasks
<Button {...on('click', post(CompleteTaskAction, { params: { taskId: task.id } }))}>Complete</Button>
```

```html
<button data-on:click="@post('/tasks/0190f3a2-…/complete')">Complete</button>
```

Un botón no tiene formulario donde pintar errores: si el input no parsea, o el caso de uso falla, el POST responde un error HTTP. Dale a una acción un `<Form>` cuando la persona pueda equivocarse.

:::note[Una acción no pinta nada]
Completa la tarea, y ya está. La fila, los contadores y la propia página de la tarea cambian porque escuchan `task.completed`, como muestra el paso 9, en esta pestaña y en todas las demás.
:::

## 8. Un formulario, en un diálogo

```sh
newt add action tasks/task-list/create-task --calls task.create --path /
newt add dialog tasks/task-list/create-task
```

Un diálogo es una señal que lo abre. `dialog('creatingTask')` da la señal `$creatingTask` y las expresiones que lo abren y lo cierran:

```tsx title="src/contexts/tasks/pages/task-list/create-task/create-task.dialog.tsx"
export const creatingTask = dialog('creatingTask')

export function CreateTaskDialog() {
  return (
    <Dialog of={creatingTask} title="New task" closeLabel="Close">
      <Form action={CreateTaskAction} initial={{ name: '', priority: 'normal' }} done={{ [creatingTask.signal]: false }}>
        <Stack>
          <Field label="Name" bind={field(CreateTaskAction, 'name')} />
          <FieldError name="priority" />
          <Inline justify="end">
            <Button variant="outline" {...on('click', creatingTask.close)}>Cancel</Button>
            <Button type="submit">Create</Button>
          </Inline>
        </Stack>
      </Form>
    </Dialog>
  )
}
```

| `<Form>` recibe | Para qué |
|---|---|
| `action` | La acción que envía. Sus señales son las de la acción, bajo su nombre: `$createTask.name`. |
| `initial` | Con qué empiezan sus campos, y a qué vuelven una vez hecha la acción. `null` es "ninguno todavía". |
| `done` | Otras señales de la página que pone una vez hecha la acción: aquí, el diálogo se cierra. |
| `params` | Los `:params` de su acción, por encima de los de la página. |

Si el input no parsea, por ejemplo un nombre vacío, la acción responde sus errores por campo: cada `<Field>` pinta los suyos debajo, y un `<FieldError name="…">` pinta los de campos sin control. Un error del dominio de tipo `validation`, `conflict`, `not_found` o `forbidden`, como un nombre ya usado, se pinta al final del formulario. Si parsea, el caso de uso se ejecuta, `done` cierra el diálogo y vacía el formulario, y la fila nueva llega por su evento.

Ábrelo desde la página, y colócalo una vez:

```tsx title="task-list.page.tsx"
<Card title="Tasks" actions={<Button {...on('click', creatingTask.open)}>New task</Button>}>
  …
</Card>
<CreateTaskDialog />
```

Las otras señales de una acción se leen y se ponen igual: `data-show={signal(CreateTaskAction, 'priority')}` muestra un elemento mientras tiene una, y `on('click', set(CreateTaskAction, { priority: 'high' }))` la pone.

## 9. Mantenlo en vivo

Una región nombra en `on` los eventos con los que se vuelve a pintar. Un caso de uso que publica uno, desde esta página, otra, un worker o la API, hace que cada página abierta que muestra la región la vuelva a pintar, cada una con sus propias señales: en todas las instancias, si comparten un clúster (Valkey).

### La región entera

Los contadores son pequeños: vuelve a pintarlos enteros con cualquier evento que los cambie.

```sh
newt add region tasks/task-list/task-counts --path /counts
```

Ponla en la descripción de la tarjeta, `<Card title="Tasks" description={<TaskCountsRegion />}>`, y di sus eventos. A las regiones se les avisa de un evento en el orden en que se registraron: registra `/counts` antes que `/rows` en `task-list.page.routes.ts`, para que los contadores cambien primero, y para que el test del paso 13 los lea en ese orden:

```tsx title="src/contexts/tasks/pages/task-list/task-counts/task-counts.region.tsx"
export const TaskCountsRegion = region('task-counts', {
  on: ['task.created', 'task.completed'],
  render: async (_signals, { modules: { task } }: RegionProps<{ task: Task_Module }>) => {
    const [all, high] = await Promise.all([task.count({}), task.count({ priority: 'high' })])
    return <Text inline>{all} tasks · {high} high</Text>
  },
})
```

`on: ['task.*']` toma todos los eventos del módulo. Nombrándolos, un evento que solo renombra una tarea no vuelve a pintar los contadores, que no cambia.

### Una fila de una lista

Volver a pintar cincuenta filas porque cambió una desperdicia trabajo, y pierde las filas que se cargaron mientras la persona hacía scroll. Pinta solo esa fila, en tres pasos.

**a)** Marca cada fila con su clave:

```tsx title="task-row.tsx"
<Row {...item(task.id)}>
```

```html
<tr data-item="0190f3a2-…">
```

**b)** Di, por evento, de qué clave se trata:

```ts title="task-rows.region.tsx"
const TaskOf = z.object({ id: z.string() })

export const TaskRowsRegion = region('task-rows', {
  on: { 'task.*': event => TaskOf.parse(event.payload).id },
  // …
})
```

**c)** En `render`, pinta esa sola cuando te la dan como `key`, si todavía encaja con lo que muestra la página. `filterOf` toma la clave como una condición más:

```tsx title="task-rows.region.tsx"
render: async ({ search, priority }, { modules: { task }, key }: RegionProps<{ task: Task_Module }>) => {
  if (key !== undefined) {
    const { items } = await task.paginate(filterOf(search, priority, key), { size: 1 })
    return <TableBody>{items.map(each => <TaskRow task={each} />)}</TableBody>
  }
  // … the table whole
}

function filterOf(search: string, priority: z.output<typeof Signals>['priority'], id?: string): TaskFilter {
  const and: Extract<TaskFilter, { and: unknown }>['and'] = []
  // … search and priority, as before
  if (id) {
    and.push({ field: 'id', op: 'eq', value: id })
  }
  return and.length > 0 ? { and } : {}
}
```

newt hace el resto:

| La página tenía la fila | `render` pinta | newt |
|---|---|---|
| sí | la fila | la sustituye |
| sí | nada | la quita: ya no encaja con la página |
| no | la fila | la añade, arriba salvo que `item(key, place)` diga `'last'` o `{ before: key }` |
| no | nada | nada: no es una que muestre esta página |

Si `on` lanza un error, como hace `parse` con un evento sin `id`, o responde algo que no es una clave, newt vuelve a pintar la región entera: nunca se salta un cambio que oye. Cada página abierta en una instancia que puede haberse perdido eventos, como cuando se le cae la conexión con el clúster, vuelve a pintar enteras sus regiones en vivo (las que tienen `on`), sin preguntar a `on`.

Cada página abierta pide con sus propias señales. Si una persona busca "report" y otra filtra por `low`, una tarea nueva llamada "Weekly report" con prioridad alta aparece para la primera y no para la segunda, desde el mismo `render`.

### Solo las páginas a las que afecta

La propia página de una tarea solo se vuelve a pintar para su tarea. La función recibe también la página abierta, sus `params` y su `actor`:

```tsx title="src/contexts/tasks/pages/task-detail/task-sheet/task-sheet.region.tsx"
export const TaskSheetRegion = region('task-sheet', {
  on: { 'task.*': (event, page) => TaskOf.parse(event.payload).id === page.params.taskId },
  render: async (_signals, { params, modules: { task } }: RegionProps<{ task: Task_Module }>) => {
    const found = await task.get(params.taskId!)
    return <Card title={found.name}>…</Card>
  },
})
```

En un contexto cuyos datos son de cada persona, comprueba quién tiene la página abierta, `(event, page) => … === page.actor?.userId`: a cada página abierta se le ofrece cada evento que escuchan sus regiones.

### Mixto

Lo que responde `on` puede depender del evento. Una lista ordenada por fecha, en la que una tarea puede volver en medio, puede pintar la fila sola con la mayoría de eventos y la región entera con ese:

```ts
on: { 'task.*': event => event.name === 'task.reopened' ? true : TaskOf.parse(event.payload).id },
```

## 10. Listas largas

Una lista larga llega de 50 en 50 filas. Su última fila, mientras haya más, pide las siguientes al entrar en pantalla, y estas ocupan su lugar:

```tsx title="task-rows.region.tsx"
const { items, nextCursor } = await task.paginate(filterOf(search, priority), { size: 50, cursor: cursor || undefined })
return (
  <TableBody>
    {items.map(each => <TaskRow task={each} />)}
    {nextCursor !== undefined && (
      <Row {...more(TaskRowsRegion, { cursor: nextCursor, search, priority })}>
        <Cell span={3}><Text tone="muted" size="sm">Loading more tasks…</Text></Cell>
      </Row>
    )}
  </TableBody>
)
```

Añade `cursor: z.string().default('')` a sus señales. Pon en `more` de qué son las filas, junto al cursor: si la persona cambia de pestaña mientras llegan las siguientes filas, esas filas no encuentran su fila, y no se pintan. El cursor nunca es una señal de la página, así que `url` nombra solo las que guarda: `url: ['search', 'priority']`.

## 11. Una página con params

```sh
newt add page tasks/task-detail --path /tasks/:taskId
```

```ts title="tasks.pages.ts"
registerTaskListPage(app.group('/tasks'))
registerTaskDetailPage(app.group('/tasks/:taskId'))
```

```ts title="src/contexts/tasks/pages/task-detail/task-detail.page.routes.ts"
export function registerTaskDetailPage<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', TaskDetailPage)                 // GET  /tasks/:taskId
  page.get('/sheet', TaskSheetRegion)          // GET  /tasks/:taskId/sheet
  page.post('/complete', CompleteTaskAction)   // POST /tasks/:taskId/complete
}
```

Sus regiones reciben los valores del camino en `params`, y se pintan en su propio GET con ellos, `/tasks/0190f3a2-…/sheet`. Sus acciones los toman en su input por nombre. Lo que una página le da a una región aparte de ellos, `<TaskSheetRegion mode="edit" />`, se queda en su elemento: al volver a pintarse, en vivo o con `refresh`, se pide a sí misma con ello.

## 12. Cuando al kit le falta algo

Hazlo una vez en `components/ui/<name>/`: su `.tsx` con una línea `Why:` en su comentario, y su `.css`, que solo lee las variables `--ui-*` del kit. `pagesAt` lo sirve después de la hoja de estilos del kit. Luego reutilízalo.

Lo que comparten dos páginas, hecho con el kit, va en `components/blocks/`; lo que enmarca páginas, en `components/layouts/`.

## 13. Pruébalo

`pagesTester` abre páginas, pinta regiones, envía acciones y mantiene una página abierta, sin navegador:

```ts title="src/contexts/tasks/pages/task-list/task-list.page.test.ts"
beforeEach(async () => {
  const database = await SqliteDatabase.open({ path: ':memory:', migrations: MIGRATIONS })
  context = testContext({ name: 'tasks', cluster: new MemoryCluster(), database })
  const composed = Tasks_Context.initialize(context.base)
  tasks = composed['task']
  const router = await pagesAt(PAGES_FOLDER, '', { authenticate: async () => ({ userId: 'tester' }), context: composed })
  registerTasksPages(router)
  pages = pagesTester(router)
})

test('the list shows the tasks', async () => {
  await tasks.create({ name: 'Write the report', priority: 'high' })
  expect(await pages.open('/tasks')).toContain('Write the report')
})

test('the rows follow the search', async () => {
  expect(await pages.region(TaskRowsRegion, { search: 'report' })).toContain('Write the report')
})

test('an empty name is an error of its field', async () => {
  const { errors } = await pages.action(CreateTaskAction, { name: ' ', priority: 'normal' })
  expect(errors.name).toBeDefined()
})

test('a task created repaints the counts, and its row alone', async () => {
  const live = await pages.live('/tasks')
  await pages.action(CreateTaskAction, { name: 'Call Ana', priority: 'low' })
  const [made] = await tasks.find({})
  expect(await live.repainted()).toEqual(['task-counts', `task-rows#${made!.id}`])
})
```

`live.repainted()` es el mejor registro de lo que vuelve a pintar un cambio: `task-rows#<key>` es esa fila sola, `task-rows` la región entera. `pages.item(TaskRowsRegion, key, signals)` pinta una fila como la pide una página en vivo, para comprobar dónde va.

## Lo que has construido

```mermaid
flowchart LR
  index[tasks.pages.ts] --> list[TaskListPage]
  index --> detail[TaskDetailPage]
  list --> counts[TaskCountsRegion]
  list --> rows[TaskRowsRegion]
  list --> dialog[CreateTaskDialog]
  rows --> row[TaskRow]
  dialog --> create[CreateTaskAction]
  row --> complete[CompleteTaskAction]
  detail --> sheet[TaskSheetRegion]
  sheet --> complete
```

| Pieza | En | Lee o llama | Se vuelve a pintar con |
|---|---|---|---|
| `TaskListPage` | `GET /tasks` | nada | nunca: lo hacen sus regiones |
| `TaskCountsRegion` | `GET /tasks/counts` | `task.count` | `task.created`, `task.completed`, entera |
| `TaskRowsRegion` | `GET /tasks/rows` | `task.paginate` | `task.*`, una fila |
| `CreateTaskAction` | `POST /tasks` | `task.create` | nada: no pinta nada |
| `TaskDetailPage` | `GET /tasks/:taskId` | nada | nunca: lo hacen sus regiones |
| `TaskSheetRegion` | `GET /tasks/:taskId/sheet` | `task.get` | `task.*` de su tarea |
| `CompleteTaskAction` | `POST /tasks/:taskId/complete` | `task.completeTask` | nada: no pinta nada |

## Siguientes pasos

- Lee [la referencia de páginas](/es/reference/pages/) para cada función y opción.
- Añade cada pieza con [`newt add page`](/es/reference/cli/add-page/), [`add region`](/es/reference/cli/add-region/), [`add action`](/es/reference/cli/add-action/), [`add dialog`](/es/reference/cli/add-dialog/) y [`add form`](/es/reference/cli/add-form/).
- Pruébalas como en [Testing](/es/guides/testing/).
