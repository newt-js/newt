---
title: Building pages
description: Build a context's screens as pages the backend paints, with Datastar, step by step.
sidebar:
  order: 4
---

This guide builds the task screens of Newthub as pages: a list you can search and filter, a dialog that creates a task, a button that completes one, a page per task, and all of it live in every browser that shows it. Each step adds one piece. For the model behind them, read [Pages](/concepts/pages/) first.

You need a context with a module to read and change. Here it is `tasks`, with its `task` module and these use cases: `find`, `paginate`, `count`, `get`, `create` and `completeTask`. Its filter, `TaskFilter`, takes `id` with `eq`, `name` with `icontains` and `priority` with `eq`.

## 1. Add the first page

```sh
newt add page tasks/task-list --path /tasks
bun install
```

The first page of a backend does what every page needs, once:

- `package.json` takes `@newt-js/html`, the JSX that writes HTML, and `@newt-js/ui-basecoat`, the kit of components.
- `tsconfig.json` compiles JSX and takes `.tsx`.
- `pages/tasks.pages.ts` registers each page of the context at its path.
- `tasks.context.ts` opens the pages once the context is made, and gives them to its base:

```ts title="src/contexts/tasks/tasks.context.ts"
const PAGES_FOLDER = join(import.meta.dir, 'pages')

// … in open(), once the context is made:
const pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
registerTasksPages(pages)
context.base.pages = pages
```

| `pagesAt` takes | What for |
|---|---|
| `PAGES_FOLDER` | The pages' folder: newt serves the CSS of its `components/ui/` after the kit's. |
| `context.base.site.app` | The prefix of every page: the site's app path, `''` at the root. |
| `ui` | The kit: its components and its stylesheet. |
| `context` | Where regions, actions and guards get their `modules` from. |
| `authenticate` | Who asks, as the context's API knows it: pages run as them, and guards see them as `actor`. |

Start the backend and open `/tasks`: the page is there, with a card that says its title.

:::note[JSX is HTML here]
Each `.tsx` of the pages starts with `/** @jsxImportSource @newt-js/html */`. Its JSX is a function that returns HTML as a string, never React. A component is called once, on the server, and that is all.
:::

## 2. Decide who sees it

A page anyone can open is rare. A guard is a middleware of the pages' router: it gets what a page gets, and answers nothing to let the request through, or a `Response` to stop it.

```ts title="src/contexts/tasks/pages/signed-in.ts"
export const signedIn = guard(({ actor, request }) => {
  if (actor) {
    return undefined
  }
  const back = encodeURIComponent(new URL(request.url).pathname)
  return Response.redirect(`/sign-in?return_to=${back}`, 302)
})
```

Put every page behind it with one group:

```ts title="src/contexts/tasks/pages/tasks.pages.ts"
export function registerTasksPages(router: HttpRouter): void {
  const app = router.group('', { middleware: signedIn })
  registerTaskListPage(app.group('/tasks'))
}
```

The guard covers each page, its regions and its actions, and the page's live stream. When it answers a redirect to something Datastar asked for, a region or an action, newt has the browser load the page again, and the guard sends it on from there.

## 3. Know where each piece goes

A page is a folder. Each piece it paints is a folder inside it, with its name, and its own pieces inside it.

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

Three rules, which the lint checks:

- **One piece, one file**, in a folder with its name. The suffix says what it is: `.page.tsx`, `.page.routes.ts`, `.region.tsx`, `.action.ts`, `.dialog.tsx`, `.form.tsx`.
- **Import downward**: what is inside your folder, what the folders above it hold, and `components/`. Never what is inside a sibling branch.
- What two branches use goes up to the folder they share, or into `components/`.

## 4. Compose the page

A page paints its whole document and places what it is made of. It reads no data: its regions do.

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

What `page` gives you goes to `<Document>` as it is: `stylesheet` is the kit's CSS and yours, `datastar` is the Datastar script newt serves, and `live` is the page's live stream, which the document opens as it loads.

A page writes no HTML nor CSS of its own: it composes the kit, `Page`, `Card`, `Stack`, `Inline`, `Grid`, `Table`, `Field`, `Input`, `Select`, `Switch`, `Tabs`, `Link`, `Avatar`, `EmptyState`, `Time`, `Button`, `Badge`, `Dialog`, `Heading` and `Text`.

## 5. Show data with a region

```sh
newt add region tasks/task-list/task-rows --path /rows
```

A region reads its modules in `render` and paints what it read. Its first argument is its signals, parsed with its schema; its second gives it `modules`, `params`, `actor`, `request` and, painted alone, `key`.

```tsx title="src/contexts/tasks/pages/task-list/task-rows/task-rows.region.tsx"
export const TaskRowsRegion = region('task-rows', {
  signals: z.object({}),
  render: async (_signals, { modules: { task } }: RegionProps<{ task: Task_Module }>) => {
    const { items } = await task.paginate({}, { size: 50 })
    return <TableBody>{items.map(each => <TaskRow task={each} />)}</TableBody>
  },
})
```

The command registered its GET, under its page's path:

```ts title="src/contexts/tasks/pages/task-list/task-list.page.routes.ts"
export function registerTaskListPage<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', TaskListPage)            // GET /tasks
  page.get('/rows', TaskRowsRegion)     // GET /tasks/rows
}
```

Place it in the page as a component. Its `render` paints one element, `<TableBody>`, and newt gives it the region's name as its id, `<tbody id="task-rows">`: that is what is replaced when it is painted again.

```tsx
<Table head={['Name', 'Priority', '']}>
  <TaskRowsRegion />
</Table>
```

A row is a component: props in, HTML out. It reads nothing and awaits nothing.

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

A link is a string with the page's whole path, its site's app path in it. Nothing checks it as it compiles: a test that opens it finds a page moved or gone.

## 6. Let the person filter: signals

Give the region signals with a schema: what the browser keeps and sends.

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

A region's signals are the page's, by their names: the page now has `$search` and `$priority`, with their defaults. Bind controls to them with `field`, and ask for the region again with `refresh`:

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

This is what the browser gets:

```html
<input class="input" type="search" data-bind="search"
  data-on:input__debounce.300ms="@get('/tasks/rows?' + …)">
```

`field(TaskRowsRegion, 'serch')` does not compile. `data-bind="serch"` would compile, and fail silently in the browser: that is why you never write Datastar's attributes by hand.

Signals Datastar sends that do not parse answer 400. `url: ['search', 'priority']` keeps them in the page's URL, `/tasks?priority=high&search=report`, so a link shows what its sender saw. They come from the URL as text, so their schema takes strings: `z.enum(['', 'high'])`, never a boolean. One that does not parse is left out, and the page paints as without it.

## 7. Change data with an action

```sh
newt add action tasks/task-detail/complete-task --calls task.completeTask --path /complete
```

An action parses its input with a schema, the module's own where it can, and calls one use case:

```ts title="src/contexts/tasks/pages/task-detail/complete-task.action.ts"
export const CompleteTaskAction = action('complete-task', {
  input: z.object({ taskId: TaskFields.shape.id }),
  run: ({ taskId }, { modules: { task } }: ActionProps<{ task: Task_Module }>) => task.completeTask({ id: taskId }),
})
```

Its input comes from three places, parsed together:

1. Its form's signals, under its name: `$completeTask.*`, if it has a form.
2. What `post(action, { input })` sends, as the page painted it.
3. Its path's `:params`, by their names. They win over the rest: the URL is the one place they come from.

Registered at `/tasks/:taskId/complete`, its `taskId` comes from the path. Send it from a button with `post`. In its own page, the path's params fill themselves; from another page, say which:

```tsx
// In /tasks/:taskId
<Button {...on('click', post(CompleteTaskAction))}>Complete</Button>

// In a row of /tasks
<Button {...on('click', post(CompleteTaskAction, { params: { taskId: task.id } }))}>Complete</Button>
```

```html
<button data-on:click="@post('/tasks/0190f3a2-…/complete')">Complete</button>
```

A button has no form to paint errors in: if the input does not parse, or the use case fails, the POST answers an HTTP error. Give an action a `<Form>` when the person can get something wrong.

:::note[An action paints nothing]
It completes the task, and that is all. The row, the counts and the task's own page change because they listen to `task.completed`, as step 9 shows, in this tab and in every other one.
:::

## 8. A form, in a dialog

```sh
newt add action tasks/task-list/create-task --calls task.create --path /
newt add dialog tasks/task-list/create-task
```

A dialog is a signal that opens it. `dialog('creatingTask')` gives the signal `$creatingTask` and the expressions that open and close it:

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

| `<Form>` takes | What for |
|---|---|
| `action` | The action it sends. Its signals are the action's, under its name: `$createTask.name`. |
| `initial` | What its fields start with, and go back to once the action is done. `null` is "none yet". |
| `done` | Other signals of the page it sets once the action is done: here, the dialog closes. |
| `params` | Its action's `:params`, over the page's own. |

If the input does not parse, a name left empty say, the action answers its errors by field: each `<Field>` paints its own under it, and a `<FieldError name="…">` paints those of fields with no control. An error of the domain of kind `validation`, `conflict`, `not_found` or `forbidden`, as a name already taken, is painted at the end of the form. If it does, the use case runs, `done` closes the dialog and empties the form, and the new row comes in by its event.

Open it from the page, and place it once:

```tsx title="task-list.page.tsx"
<Card title="Tasks" actions={<Button {...on('click', creatingTask.open)}>New task</Button>}>
  …
</Card>
<CreateTaskDialog />
```

Other signals of an action are read and set the same way: `data-show={signal(CreateTaskAction, 'priority')}` shows an element while it has one, and `on('click', set(CreateTaskAction, { priority: 'high' }))` sets it.

## 9. Keep it live

A region names the events it is painted again on, in `on`. A use case that publishes one, from this page, another one, a worker or the API, has every open page that shows the region paint it again, each with its own signals: on every instance, if they share a cluster (Valkey).

### The whole region

The counts are small: paint them again whole on any event that changes them.

```sh
newt add region tasks/task-list/task-counts --path /counts
```

Put it in the card's description, `<Card title="Tasks" description={<TaskCountsRegion />}>`, and say its events. Regions are told of an event in the order they were registered: register `/counts` before `/rows` in `task-list.page.routes.ts`, so the counts change first, and so the test of step 13 reads them in that order:

```tsx title="src/contexts/tasks/pages/task-list/task-counts/task-counts.region.tsx"
export const TaskCountsRegion = region('task-counts', {
  on: ['task.created', 'task.completed'],
  render: async (_signals, { modules: { task } }: RegionProps<{ task: Task_Module }>) => {
    const [all, high] = await Promise.all([task.count({}), task.count({ priority: 'high' })])
    return <Text inline>{all} tasks · {high} high</Text>
  },
})
```

`on: ['task.*']` takes every event of the module. Naming them, an event that only renames a task does not repaint the counts, which it does not change.

### One row of a list

Painting fifty rows again because one changed wastes work, and loses the rows loaded as the person scrolled. Paint the one row instead, in three steps.

**a)** Mark each row with its key:

```tsx title="task-row.tsx"
<Row {...item(task.id)}>
```

```html
<tr data-item="0190f3a2-…">
```

**b)** Say, by event, which key it is about:

```ts title="task-rows.region.tsx"
const TaskOf = z.object({ id: z.string() })

export const TaskRowsRegion = region('task-rows', {
  on: { 'task.*': event => TaskOf.parse(event.payload).id },
  // …
})
```

**c)** In `render`, paint that one alone when it is given as `key`, if it still fits what the page shows. `filterOf` takes the key as one more condition:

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

newt does the rest:

| The page had the row | `render` paints | newt |
|---|---|---|
| yes | the row | replaces it |
| yes | nothing | takes it away: it no longer fits the page |
| no | the row | adds it, at the top unless `item(key, place)` says `'last'` or `{ before: key }` |
| no | nothing | nothing: it is not one this page shows |

If `on` throws, as `parse` does on an event without an `id`, or answers something that is not a key, newt paints the region again whole: it never skips a change it hears. Every page open on an instance that may have missed events, as when its connection to the cluster drops, paints its live regions (those with `on`) again whole, without asking `on`.

Each open page asks with its own signals. If one person searches "report" and another filters by `low`, a new task named "Weekly report" with high priority shows up for the first and not for the second, from the same `render`.

### Only the pages it is about

A task's own page paints again only for its task. The function also gets the open page, its `params` and its `actor`:

```tsx title="src/contexts/tasks/pages/task-detail/task-sheet/task-sheet.region.tsx"
export const TaskSheetRegion = region('task-sheet', {
  on: { 'task.*': (event, page) => TaskOf.parse(event.payload).id === page.params.taskId },
  render: async (_signals, { params, modules: { task } }: RegionProps<{ task: Task_Module }>) => {
    const found = await task.get(params.taskId!)
    return <Card title={found.name}>…</Card>
  },
})
```

Of a context whose data is each person's, check who has the page open, `(event, page) => … === page.actor?.userId`: every open page is offered every event its regions listen to.

### Mixed

What `on` answers can depend on the event. A list sorted by date, where a task can come back in the middle, can paint the row alone for most events and the region whole for that one:

```ts
on: { 'task.*': event => event.name === 'task.reopened' ? true : TaskOf.parse(event.payload).id },
```

## 10. Long lists

A long list comes 50 rows at a time. Its last row, while there are more, asks for the next ones as it comes into view, and they take its place:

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

Add `cursor: z.string().default('')` to its signals. Put in `more` what the rows are of, beside the cursor: if the person changes the tab while the next rows come, those rows find their row gone, and are not painted. The cursor is never a signal of the page, so `url` names only the ones it keeps: `url: ['search', 'priority']`.

## 11. A page with params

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

Its regions get the path's values in `params`, and are painted at their own GET with them, `/tasks/0190f3a2-…/sheet`. Its actions take them in their input by name. What a page gives a region beside them, `<TaskSheetRegion mode="edit" />`, stays on its element: painted again, live or by `refresh`, it asks for itself with it.

## 12. When the kit lacks something

Make it once in `components/ui/<name>/`: its `.tsx` with a `Why:` line in its comment, and its `.css`, which reads only the kit's `--ui-*` variables. `pagesAt` serves it after the kit's stylesheet. Then reuse it.

What two pages share, made of the kit, goes in `components/blocks/`; what frames pages, in `components/layouts/`.

## 13. Test it

`pagesTester` opens pages, paints regions, sends actions and keeps a page open, with no browser:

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

`live.repainted()` is the best record of what a change repaints: `task-rows#<key>` is that row alone, `task-rows` the region whole. `pages.item(TaskRowsRegion, key, signals)` paints one row as a live page asks for it, to check where it goes.

## What you built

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

| Piece | At | Reads or calls | Painted again on |
|---|---|---|---|
| `TaskListPage` | `GET /tasks` | nothing | never: its regions are |
| `TaskCountsRegion` | `GET /tasks/counts` | `task.count` | `task.created`, `task.completed`, whole |
| `TaskRowsRegion` | `GET /tasks/rows` | `task.paginate` | `task.*`, one row |
| `CreateTaskAction` | `POST /tasks` | `task.create` | none: it paints nothing |
| `TaskDetailPage` | `GET /tasks/:taskId` | nothing | never: its regions are |
| `TaskSheetRegion` | `GET /tasks/:taskId/sheet` | `task.get` | `task.*` of its task |
| `CompleteTaskAction` | `POST /tasks/:taskId/complete` | `task.completeTask` | none: it paints nothing |

## Next steps

- Read [the pages reference](/reference/pages/) for every function and option.
- Add each piece with [`newt add page`](/reference/cli/add-page/), [`add region`](/reference/cli/add-region/), [`add action`](/reference/cli/add-action/), [`add dialog`](/reference/cli/add-dialog/) and [`add form`](/reference/cli/add-form/).
- Test them as in [Testing](/guides/testing/).
