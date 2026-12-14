---
title: Páginas
description: Pantallas que el backend pinta como HTML, que Datastar y los eventos de tus casos de uso mantienen en vivo.
sidebar:
  order: 13.5
---

Las pantallas de un contexto pueden ser **páginas**: HTML que su backend pinta en el servidor, con [Datastar](https://data-star.dev) para lo que cambia en el navegador. Una página no necesita build de frontend, no guarda ninguna copia de tus datos en el navegador y no llama a ninguna API JSON. Lee tus módulos como lo hace una ruta, mediante sus casos de uso.

Esta página explica el modelo: sus piezas, cómo encajan y qué pasa con el tiempo. Para construir una paso a paso, lee [Construir páginas](/es/guides/pages/). Para cada opción, lee [la referencia de páginas](/es/reference/pages/).

:::tip[Páginas o una app]
Un contexto muestra sus pantallas como páginas, o como una app hecha con cualquier herramienta y [servida junto a su API](/es/guides/app/). Las páginas encajan en pantallas que son sobre todo datos y formularios: back offices, paneles, herramientas de administración. Elige una app cuando el navegador tenga que hacer mucho por su cuenta, como un editor o un mapa. Un contexto puede tener las dos: sus páginas en su raíz y una app en un camino propio, como `/spa`.
:::

## La idea

El servidor pinta HTML. Datastar, un pequeño script que newt sirve con las páginas, lee atributos de ese HTML y hace tres cosas:

| Qué | Atributo de Datastar | Qué significa |
|---|---|---|
| Guarda estado | `data-signals`, `data-bind` | Variables del navegador, como `$search`, atadas a inputs. |
| Reacciona | `data-on:click`, `data-show` | "Al hacer clic, haz esto." "Muéstrame mientras esto sea cierto." |
| Habla con el servidor | `@get(…)`, `@post(…)` | Pide una URL. Lo que vuelve es HTML que ocupa el lugar de una parte de la página. |

Lo que vuelve viaja por **SSE** (server-sent events): una respuesta HTTP que se queda abierta mientras el servidor envía eventos por ella. Datastar los entiende: "pon este HTML donde está el elemento con id `task-rows`".

Nunca escribes esos atributos a mano. newt los escribe a partir de objetos tipados, así que un nombre mal escrito no compila.

:::note[La regla]
El servidor es la verdad. El navegador solo guarda lo que la persona está tocando: lo que escribe en un buscador, la pestaña que eligió, si un diálogo está abierto. Todo lo demás se le pide al servidor, ya pintado.
:::

## Las piezas

Seis piezas. Todo lo demás está hecho de ellas.

| Pieza | HTTP | Se hace con | Qué hace |
|---|---|---|---|
| **Página** | GET | `page(paint)` | Pinta el documento entero, su `<html>` y su marco, y coloca en él regiones y componentes. |
| **Región** | GET | `region(name, options)` | Una parte de una página que **lee** datos y se vuelve a pintar sola: cuando un control la pide, o cuando un evento cambia lo que muestra. |
| **Acción** | POST | `action(name, options)` | Lo que **cambia** datos: parsea su input con un schema y llama a un caso de uso. No pinta nada. |
| **Componente** | ninguno | una función | Entran props, sale HTML. No lee nada ni espera nada. |
| **Señal** | ninguno | el schema de una región o de una acción | Una variable del navegador: `$search`, `$createTask.name`. |
| **Guard** | ninguno | `guard(check)` | Un middleware que decide quién entra, en un grupo de rutas. |

Quién hace qué está fijado:

- **Una página y una región leen.** Llaman a `get`, `find`, `paginate` o `count`, y no cambian nada.
- **Una acción escribe.** Llama a un caso de uso. Nunca vuelve a pintar: lo que cambió lo vuelven a pintar las regiones que escuchan los eventos del caso de uso.
- **Un componente pinta** lo que le dan.

## Cómo encajan

Las páginas son rutas. `pagesAt` le da a un contexto un router para sus páginas, del mismo tipo que el que usan las rutas de sus módulos. Cada página es un grupo de él, con sus regiones y acciones debajo, detrás de un guard. Las regiones y las acciones llegan a los módulos del contexto, y los eventos del módulo vuelven a las regiones por el stream en vivo de cada página abierta.

```mermaid
flowchart TD
  browser[Navegador: la página, con Datastar]
  router[Router de las páginas, de pagesAt]
  guard[Guard del grupo]
  page[Página: pinta el documento]
  region[Región: lee]
  action[Acción: escribe]
  module[Módulo y sus casos de uso]
  bus[Bus de eventos del contexto]
  live[Stream en vivo de cada página abierta]
  open[Cada navegador que tiene la página abierta]
  browser -->|GET página, GET región, POST acción| router
  router --> guard
  guard --> page
  guard --> region
  guard --> action
  page -->|coloca| region
  region -->|get, find, paginate| module
  action -->|un caso de uso| module
  module -->|publica eventos| bus
  bus -->|regiones que escuchan| live
  bus -->|a las demás instancias| cluster[Clúster]
  cluster -->|regiones de las demás instancias| live
  live -->|vuelve a pintar esta región| open
```

El contexto abre sus páginas una vez hecho, y se las da a su base:

```ts title="src/contexts/tasks/tasks.context.ts"
const pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
registerTasksPages(pages)
context.base.pages = pages
```

`registerTasksPages` registra cada página en su camino, detrás de su guard:

```ts title="src/contexts/tasks/pages/tasks.pages.ts"
export function registerTasksPages(router: HttpRouter): void {
  const app = router.group('', { middleware: signedIn })
  registerTaskListPage(app.group('/tasks'))
  registerTaskDetailPage(app.group('/tasks/:taskId'))
}
```

Y cada página se registra a sí misma y lo que la compone:

```ts title="src/contexts/tasks/pages/task-list/task-list.page.routes.ts"
export function registerTaskListPage<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', TaskListPage)               // GET  /tasks
  page.get('/counts', TaskCountsRegion)    // GET  /tasks/counts
  page.get('/rows', TaskRowsRegion)        // GET  /tasks/rows
  page.post('', CreateTaskAction)          // POST /tasks
}

export function registerTaskDetailPage<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', TaskDetailPage)                 // GET  /tasks/:taskId
  page.get('/sheet', TaskSheetRegion)          // GET  /tasks/:taskId/sheet
  page.post('/complete', CompleteTaskAction)   // POST /tasks/:taskId/complete
}
```

## Qué pasa con el tiempo

Cuatro momentos cubren todo lo que hace una página.

### 1. La página carga

El navegador pide la página. El guard la deja pasar, y la página pinta su documento con sus regiones dentro, cada una leyendo sus módulos. El documento lleva Datastar y, al cargar, abre el **stream en vivo** de la página: el mismo camino con `?newt-live`, un SSE que sigue abierto mientras lo esté la página.

```mermaid
sequenceDiagram
  participant B as Navegador
  participant G as Guard
  participant P as Página
  participant R as Región
  participant M as Módulo
  B->>G: GET /tasks
  G->>P: quien pide ha iniciado sesión
  P->>R: píntate
  R->>M: pagina las tareas
  M-->>R: tareas
  R-->>P: filas
  P-->>B: documento HTML entero, con Datastar
  B->>G: GET /tasks?newt-live
  Note over B,G: sigue abierto mientras lo esté la página
```

### 2. Un control pide una región

Una pestaña, un buscador o un botón cambia una señal y vuelve a pedir una región con `refresh`. Datastar envía todas las señales de la página con la petición. La región parsea las suyas con su schema, lee su módulo y se pinta. Datastar pone lo que vuelve donde está el elemento de la región.

```mermaid
sequenceDiagram
  participant B as Navegador
  participant R as Región
  participant M as Módulo
  Note over B: la persona elige la pestaña Alta
  B->>B: $priority = 'high'
  B->>R: GET /tasks/rows, con las señales
  R->>M: pagina las tareas de prioridad alta
  M-->>R: tareas
  R-->>B: SSE, parchea el elemento task-rows
  B->>B: sustituye task-rows
```

### 3. Una acción cambia algo

Un formulario o un botón hace un POST a una acción. La acción parsea su input, las señales de su formulario y los parámetros de su camino, con su schema. Si no parsean, responde los errores por campo, y el formulario pinta cada uno bajo su campo; enviado por un botón, el POST responde en cambio un error HTTP. Si parsean, llama a un caso de uso y responde el `done` de su formulario: un diálogo cerrado, un campo vaciado. No vuelve a pintar nada por sí misma.

```mermaid
sequenceDiagram
  participant B as Navegador
  participant A as Acción
  participant M as Módulo
  participant E as Bus de eventos
  B->>A: POST /tasks, con $createTask
  A->>A: parsea el input con su schema
  alt no parsea
    A-->>B: SSE, los errores por campo
  else parsea
    A->>M: crea la tarea
    M->>E: task.created
    A-->>B: SSE, las señales de done
  end
```

### 4. Un evento vuelve a pintar las páginas abiertas

Un caso de uso publica un evento, desde esta página o cualquier otra, desde un worker o desde la API, en cualquier instancia que comparta el clúster (Valkey, ver [Varias instancias](/es/guides/scaling/)). Por cada región que lo escucha, newt le pregunta a su `on` qué debe volver a pintar cada página abierta, y se lo dice a esas páginas por su stream en vivo. Cada página pide entonces esa región con sus propias señales: su propia búsqueda, su propia pestaña. Así, una tarea creada aquí aparece en la lista de otra persona, si encaja con lo que está mirando, y solo ahí. Si una instancia puede haberse perdido eventos, porque se le cayó la conexión con el clúster, cada página abierta en ella repinta enteras sus regiones en vivo (las que tienen `on`), sin preguntar a `on`.

```mermaid
sequenceDiagram
  participant M as Módulo
  participant E as Bus de eventos
  participant C as Clúster
  participant L as Stream en vivo de una página
  participant B as Navegador
  participant R as Región
  M->>E: task.completed, id 42
  E->>L: la región task-rows escucha task.*
  L->>L: su on dice clave 42
  L-->>B: newt-repaint, task-rows, clave 42
  B->>R: GET /tasks/rows?key=42, con sus propias señales
  R-->>B: la fila de 42, o nada
  B->>B: sustituye la fila, la quita o la añade
  E-)C: task.completed, a las demás instancias
  Note right of C: cada una repinta las páginas abiertas en ella
```

## Señales

Una señal es una variable del navegador, que se envía al servidor con cada `@get` y `@post`. En newt sale de un schema, nunca de un string:

- **Las señales de una región** son las de la página, por sus nombres: la región `task-rows` con `search` en su schema le da a la página `$search`.
- **Las señales de una acción** son las de su formulario, bajo su nombre: la acción `create-task` da `$createTask.name`, así que dos formularios de una página nunca comparten una.

Las atas y las lees con funciones que solo aceptan nombres que tiene su schema:

```tsx
<Input type="search" bind={field(TaskRowsRegion, 'search')} />
<div data-show={signal(CreateTaskAction, 'name')}>…</div>
<Button {...on('click', set(CreateTaskAction, { priority: 'high' }))}>High</Button>
```

Una región puede guardar sus señales en la URL de la página, `/tasks?priority=high&search=report`, para que un enlace muestre lo que vio quien lo compartió.

## En vivo, por evento

Una región nombra los eventos con los que se vuelve a pintar. Lo que responde, para cada evento y cada página abierta, decide cuánto se vuelve a pintar:

| `on` responde | Qué se vuelve a pintar |
|---|---|
| `true` | La región, entera. |
| una clave, un string | Solo el elemento marcado con esa clave, `item(key)`. |
| `false`, `null` o `undefined` | Nada, en esa página. |

```ts
// What an event of a task carries, read with a schema: an event's payload is JSON.
const TaskOf = z.object({ id: z.string(), ownerId: z.string() })

// The whole region, on any task event.
on: ['task.*']

// Only some events.
on: ['task.created', 'task.completed']

// Only the page of that task.
on: { 'task.*': (event, page) => TaskOf.parse(event.payload).id === page.params.taskId }

// Only its row, in every list that shows it.
on: { 'task.*': event => TaskOf.parse(event.payload).id }

// Only for its owner.
on: { 'task.*': (event, page) => TaskOf.parse(event.payload).ownerId === page.actor?.userId }
```

Una fila pintada sola ocupa el lugar de la que tiene la página, desaparece si ya no encaja con las pestañas y la búsqueda de la página, o se añade donde diga `item(key, place)` si la página no la tenía. Cada página decide con sus propias señales, en el mismo `render`: no hay código propio para las actualizaciones en vivo.

## Lo que no hay

- Ningún estado de tus datos en el navegador, ni store que mantener sincronizado.
- Ni `fetch`, ni JSON, ni router en el cliente.
- Ningún paso de build para las páginas: son TypeScript que ejecuta el backend.
- Ni HTML ni CSS propios en una página: compone los componentes de un kit, `@newt-js/ui-basecoat`. Lo que le falta al kit va una vez en `components/ui/`, y se reutiliza.

## Siguientes pasos

- [Construye páginas](/es/guides/pages/) paso a paso.
- Lee [la referencia de páginas](/es/reference/pages/) para cada función y opción.
- Consulta [eventos y suscripciones](/es/concepts/events/), de donde salen los eventos que vuelven a pintar las páginas.
