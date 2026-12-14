---
title: Pages
description: Screens the backend paints as HTML, kept live by Datastar and the events of your use cases.
sidebar:
  order: 13.5
---

A context's screens can be **pages**: HTML its backend paints on the server, with [Datastar](https://data-star.dev) for what changes in the browser. A page needs no frontend build, holds no copy of your data in the browser, and calls no JSON API. It reads your modules the way a route does, through their use cases.

This page explains the model: its pieces, how they fit together and what happens over time. To build one step by step, read [Building pages](/guides/pages/). For every option, read [the pages reference](/reference/pages/).

:::tip[Pages or an app]
A context shows its screens as pages, or as an app built with any tool and [served beside its API](/guides/app/). Pages fit screens that are mostly data and forms: back offices, dashboards, admin tools. Choose an app when the browser has to do a lot on its own, such as an editor or a map. A context can have both: its pages at its root and an app at a path of its own, such as `/spa`.
:::

## The idea

The server paints HTML. Datastar, a small script newt serves with the pages, reads attributes in that HTML and does three things:

| What | Datastar attribute | What it means |
|---|---|---|
| Keeps state | `data-signals`, `data-bind` | Variables in the browser, such as `$search`, bound to inputs. |
| Reacts | `data-on:click`, `data-show` | "On click, do this." "Show me while this is true." |
| Talks to the server | `@get(…)`, `@post(…)` | Asks a URL. What comes back is HTML that takes the place of part of the page. |

What comes back travels over **SSE** (server-sent events): an HTTP answer that stays open while the server sends events through it. Datastar understands them: "put this HTML where the element with id `task-rows` is".

You never write those attributes by hand. newt writes them from typed objects, so a wrong name does not compile.

:::note[The rule]
The server is the truth. The browser only keeps what the person is touching: what they type in a search box, the tab they chose, whether a dialog is open. Everything else is asked of the server, already painted.
:::

## The pieces

Six pieces. Everything else is made of them.

| Piece | HTTP | Made with | What it does |
|---|---|---|---|
| **Page** | GET | `page(paint)` | Paints the whole document, its `<html>` and its frame, and places regions and components in it. |
| **Region** | GET | `region(name, options)` | A part of a page that **reads** data, and is painted again on its own: when a control asks for it, or when an event changes what it shows. |
| **Action** | POST | `action(name, options)` | What **changes** data: it parses its input with a schema and calls one use case. It paints nothing. |
| **Component** | none | a function | Props in, HTML out. It reads nothing and awaits nothing. |
| **Signal** | none | the schema of a region or an action | A variable of the browser: `$search`, `$createTask.name`. |
| **Guard** | none | `guard(check)` | A middleware that decides who gets in, on a group of routes. |

Who does what is fixed:

- **A page and a region read.** They call `get`, `find`, `paginate` or `count`, and change nothing.
- **An action writes.** It calls one use case. It never repaints: what it changed is repainted by the regions that listen to the use case's events.
- **A component paints** what it is given.

## How they fit together

Pages are routes. `pagesAt` gives a context a router for its pages, the same kind of router its modules' routes use. Each page is a group of it, with its regions and actions under it, behind a guard. Regions and actions reach the context's modules, and the module's events come back to the regions through the live stream of each open page.

```mermaid
flowchart TD
  browser[Browser: the page, with Datastar]
  router[Pages router, from pagesAt]
  guard[Guard of the group]
  page[Page: paints the document]
  region[Region: reads]
  action[Action: writes]
  module[Module and its use cases]
  bus[Event bus of the context]
  live[Live stream of each open page]
  open[Every browser that has the page open]
  browser -->|GET page, GET region, POST action| router
  router --> guard
  guard --> page
  guard --> region
  guard --> action
  page -->|places| region
  region -->|get, find, paginate| module
  action -->|one use case| module
  module -->|publishes events| bus
  bus -->|regions that listen| live
  bus -->|to the other instances| cluster[Cluster]
  cluster -->|regions on the other instances| live
  live -->|paint this region again| open
```

The context opens its pages once it is made, and gives them to its base:

```ts title="src/contexts/tasks/tasks.context.ts"
const pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
registerTasksPages(pages)
context.base.pages = pages
```

`registerTasksPages` registers each page at its path, behind its guard:

```ts title="src/contexts/tasks/pages/tasks.pages.ts"
export function registerTasksPages(router: HttpRouter): void {
  const app = router.group('', { middleware: signedIn })
  registerTaskListPage(app.group('/tasks'))
  registerTaskDetailPage(app.group('/tasks/:taskId'))
}
```

And each page registers itself and what it is made of:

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

## What happens over time

Four moments cover everything a page does.

### 1. The page loads

The browser asks for the page. The guard lets it through, and the page paints its document with its regions inside it, each region reading its modules. The document carries Datastar and, as it loads, opens the page's **live stream**: the same path with `?newt-live`, an SSE that stays open while the page does.

```mermaid
sequenceDiagram
  participant B as Browser
  participant G as Guard
  participant P as Page
  participant R as Region
  participant M as Module
  B->>G: GET /tasks
  G->>P: who asks is signed in
  P->>R: paint yourself
  R->>M: paginate tasks
  M-->>R: tasks
  R-->>P: rows
  P-->>B: whole HTML document, with Datastar
  B->>G: GET /tasks?newt-live
  Note over B,G: stays open while the page does
```

### 2. A control asks for a region

A tab, a search box or a button changes a signal and asks for a region again with `refresh`. Datastar sends every signal of the page with the request. The region parses its own with its schema, reads its module and paints itself. Datastar puts what comes back where the region's element is.

```mermaid
sequenceDiagram
  participant B as Browser
  participant R as Region
  participant M as Module
  Note over B: the person picks the tab High
  B->>B: $priority = 'high'
  B->>R: GET /tasks/rows, with the signals
  R->>M: paginate the high-priority tasks
  M-->>R: tasks
  R-->>B: SSE, patch the element task-rows
  B->>B: replace task-rows
```

### 3. An action changes something

A form or a button posts to an action. The action parses its input, its form's signals and its path's params, with its schema. If they do not parse, it answers the errors by field, and the form paints each under its field; sent by a button, the POST answers an HTTP error instead. If they do, it calls one use case, and answers its form's `done`: a dialog closed, a field emptied. It repaints nothing itself.

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Action
  participant M as Module
  participant E as Event bus
  B->>A: POST /tasks, with $createTask
  A->>A: parse the input with its schema
  alt it does not parse
    A-->>B: SSE, the errors by field
  else it parses
    A->>M: create the task
    M->>E: task.created
    A-->>B: SSE, the signals of done
  end
```

### 4. An event repaints the pages open

A use case publishes an event, from this page or any other, from a worker or from the API, on any instance that shares the cluster (Valkey, see [Running several instances](/guides/scaling/)). For each region that listens to it, newt asks its `on` what each open page should paint again, and tells those pages through their live stream. Each page then asks for that region with its own signals: its own search, its own tab. So a task created here shows up in another person's list, if it fits what they are looking at, and only there. If an instance may have missed events, because its connection to the cluster dropped, every page open on it repaints its live regions (those with `on`) whole, without asking `on`.

```mermaid
sequenceDiagram
  participant M as Module
  participant E as Event bus
  participant C as Cluster
  participant L as Live stream of a page
  participant B as Browser
  participant R as Region
  M->>E: task.completed, id 42
  E->>L: the region task-rows listens to task.*
  L->>L: its on says key 42
  L-->>B: newt-repaint, task-rows, key 42
  B->>R: GET /tasks/rows?key=42, with its own signals
  R-->>B: the row of 42, or nothing
  B->>B: replace the row, take it away, or add it
  E-)C: task.completed, to the other instances
  Note right of C: each repaints the pages open on it
```

## Signals

A signal is a variable of the browser, sent to the server with every `@get` and `@post`. In newt it comes from a schema, never from a string:

- **A region's signals** are the page's, by their names: the region `task-rows` with `search` in its schema gives the page `$search`.
- **An action's signals** are its form's, under its name: the action `create-task` gives `$createTask.name`, so two forms of one page never share one.

You bind and read them with functions that only take names their schema has:

```tsx
<Input type="search" bind={field(TaskRowsRegion, 'search')} />
<div data-show={signal(CreateTaskAction, 'name')}>…</div>
<Button {...on('click', set(CreateTaskAction, { priority: 'high' }))}>High</Button>
```

A region can keep its signals in the page's URL, `/tasks?priority=high&search=report`, so a link shows what the person who shared it saw.

## Live, by event

A region names the events it is painted again on. What it answers, for each event and each open page, decides how much is repainted:

| `on` answers | What is painted again |
|---|---|
| `true` | The region, whole. |
| a key, a string | Only the item marked with that key, `item(key)`. |
| `false`, `null` or `undefined` | Nothing, in that page. |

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

A row painted alone takes the place of the one the page has, goes away if it no longer fits the page's tabs and search, or is added where `item(key, place)` says if the page did not have it. Each page decides with its own signals, in the same `render`: there is no code of its own for live updates.

## What there is not

- No state of your data in the browser, and no store to keep in sync.
- No `fetch`, no JSON, no client-side router.
- No build step for the pages: they are TypeScript the backend runs.
- No HTML or CSS of your own in a page: it composes the components of a kit, `@newt-js/ui-basecoat`. What the kit lacks goes once in `components/ui/`, and is reused.

## Next steps

- [Build pages](/guides/pages/) step by step.
- Read [the pages reference](/reference/pages/) for every function and option.
- See [events and subscriptions](/concepts/events/), where the events that repaint pages come from.
