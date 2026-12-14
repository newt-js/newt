---
title: Pages API
description: What @newt-js/core/http, @newt-js/html and @newt-js/ui-basecoat export to paint pages with Datastar.
sidebar:
  order: 2.5
---

Pages are painted on the server with three packages: `@newt-js/core/http` makes pages, regions, actions and guards and serves them; `@newt-js/html` is the JSX that writes HTML, and Datastar; `@newt-js/ui-basecoat` is the kit of components they compose. For the model, read [Pages](/concepts/pages/); to build them, [Building pages](/guides/pages/).

```ts
import { action, guard, item, more, page, pagesAt, post, refresh, region } from '@newt-js/core/http'
import { field, Form, FieldError, set, signal }                           from '@newt-js/core/http'
import { pagesTester }                                                    from '@newt-js/core/http/testing'
import { Document, on, onIntersect }                                      from '@newt-js/html'
import { basecoat, dialog, Dialog, Table, Row, Cell }                     from '@newt-js/ui-basecoat'
```

Each `.tsx` of pages starts with `/** @jsxImportSource @newt-js/html */`.

## pagesAt

`pagesAt(folder: string, prefix: string, options?: PagesOptions): Promise<HttpRouter>` makes the router of a context's pages, at `prefix`, its site's app path. Pages, regions and actions are registered on it with `get` and `post`, in groups and behind middleware, as any route. Give it to the context's base, `context.base.pages = router`, once they are registered.

| Option | Type | What for |
|---|---|---|
| `ui` | `UiKit` | The kit its pages compose, as `basecoat`: its stylesheet first. |
| `authenticate` | `Authenticator` | Who asks, as the context's API knows it. Each page, region, action and guard runs as them, and gets them as `actor`. |
| `context` | `BoundedContext` | The context whose modules every page, region, action and guard gets, published or not. |
| `styles` | `string[]` | More CSS files, after the kit's and those of `folder`'s `components/ui/`. Nothing compiles them. |

`folder` is the pages' own: the CSS of each component of its `components/ui/` is served after the kit's. All the CSS is served as one file, at a path that changes with what it says, so a browser keeps it until it changes. Datastar is served under the prefix, at `/_newt/`, at a path with its version. Neither goes through middleware nor `authenticate`.

Registering throws, as the backend starts:

- A page or a region registered with something other than `get`, or an action with something other than `post`.
- A router not made by `pagesAt`.
- Two pieces of one name in a context: two regions, two actions, or a region and an action.
- A region with `on`, on pages made without `context`.
- A region with `url` whose `signals` is not a `z.object`.

Painting throws, as a page that paints the piece is asked for, and that request answers 500:

- A region painted, or an action sent, that no page's routes register: the error says where to register it.
- A `:param` of an action's path that `post` does not fill and the page sending it does not have.

## page

`page<Modules>(paint: (props: PageProps<Modules>) => Painted): Page<Modules>` makes a page, a GET once registered. It paints its whole document, or answers a `Response` of its own, such as a redirect.

| `PageProps` | Type | What |
|---|---|---|
| `request` | `HttpRequest` | The request. |
| `params` | `Record<string, string>` | Its path's `:params`. |
| `actor` | `Actor \| null` | Who asks, if `authenticate` says. |
| `modules` | `Modules` | The modules of the context, by name. |
| `stylesheet` | `string \| null` | Where the stylesheet is, for `<Document>`. |
| `datastar` | `string` | Where Datastar is, for `<Document>`. |
| `live` | `string \| null` | Where its live stream is, for `<Document>`. |

At its path with `?newt-live`, a page is its **live stream**: an SSE its `<Document>` opens as it loads, behind the same middleware, that stays open while the page does. newt sends by it what each event has the page paint again, and a comment every 5 seconds so no proxy closes it.

## region

`region<S, Modules>(name: string, options: RegionOptions<S, Modules>): Region<S>` makes a region: a part of a page that reads, a GET once registered. Used as a component, `<TaskRowsRegion />`. Its `render` paints one element, `<TableBody>`, and newt gives it the region's name as its id, `<tbody id="task-rows">`: what is replaced when it is painted again. A `render` that paints no element, or one with an `id` of its own, throws. `name` is in kebab-case and one per context.

| Option | Type | Default | What |
|---|---|---|---|
| `signals` | a zod object | none | What it needs of the browser: parsed with it, which keeps only its own and fills in its defaults. Its keys are the page's signals, by their names. Signals Datastar sends that do not parse answer 400. |
| `render` | `(signals, props: RegionProps<Modules>) => Html \| Promise<Html>` | required | What it paints. |
| `on` | `string[] \| Record<string, RepaintsOn>` | `[]` | The events it is painted again on. See [Live](#live). |
| `url` | `boolean \| string[]` | `false` | Keeps its signals, or those named, in its page's URL as its query. They come from it as text: their schema takes strings. One that does not parse is left out. |

`RegionProps` are `modules`, `actor`, `request` and `params` of its page, and `key`: the key of the one item it is asked to paint alone, as an event said it.

What a page gives a region beside its signals, `<TaskSheetRegion mode="edit" />`, stays on its element: painted again, live or by `refresh`, it asks for itself with it.

### refresh

`refresh(region, { append?, input? }): string` is the expression that asks for a region again, for a `data-on:…`: `on('input', refresh(TaskRowsRegion), { debounce: '300ms' })`. Datastar sends every signal of the page, and puts what comes back where the region's element is.

| Option | What |
|---|---|
| `append` | Adds what it paints below what is there, instead of painting it again. |
| `input` | Values of its signals for this request alone: never signals of the page, nor in its URL. |

### more

`more(region, input): attributes` is what the last row of a list spreads to ask for the next page as it comes into view: `<Row {...more(TaskRowsRegion, { cursor, search })}>`. What comes takes its place, with a row like it at its end if there are more. Put in `input` what the rows are of beside the cursor: rows that come once that changed find their row gone, and are not painted.

### item

`item(key: string, place?: ItemPlace): attributes` marks an item of a region, a row, with its key: `<Row {...item(task.id)}>`. A key is letters, digits, `-` and `_`. `place` says where it goes, painted alone, in a page that does not have it:

| `ItemPlace` | Where |
|---|---|
| `'first'` | At the top. The default. |
| `'last'` | At the end, once the page has every item. |
| `{ before: key }` | Before the item with that key, as the list sorts them. Where that one is not loaded yet, it comes with its page, never twice. |

## Live

`on` lists the events a region is painted again on, as a module publishes them, with `*` for any: `['task.*']` paints it again whole in every open page that shows it, on every instance that shares the cluster: the region subscribes with `{ strategy: 'broadcast' }`, see [the cluster](/guides/scaling/#the-cluster). Regions are told in the order they were registered.

As a record, each pattern takes a `RepaintsOn`, `(event: PublishedEvent, page: OpenPage) => boolean | string | null | undefined`, asked for each open page of the context's pages; a page that does not show the region ignores what it is told:

| It answers | That page paints again |
|---|---|
| `true` | The region, whole. |
| a string | The item with that key alone, as `item(key)` marked it. |
| `false`, `null`, `undefined` | Nothing. |

`OpenPage` is `{ path, params, actor }`: the page's own path, its params and who has it open. An event's `payload` is JSON, on the instance that published it as on the others: read it with a schema.

Where `on` cannot say, the region is painted again whole: when the function throws, as a schema's `parse` does on an event it does not fit, and when it answers a string that is not a key. A page that has no other item of the region asks for it whole too.

`on` is asked only for the events its instance hears. When the instance may have missed some, as its cluster connects again or when it hears a message it cannot read, every region with `on` is painted again whole in every page open on it, and `on` is not asked.

A region asked for one item alone gets its `key` and paints that item, if it is still one it shows with the page's signals, or none. newt puts it in place of the one the page has, takes that one away, or adds it where its `place` says. Painting another item than the one asked for is an error.

## action

`action<S, R, Modules>(name: string, options: ActionOptions<S, R, Modules>): Action<S, R, Modules>` makes an action: a POST once registered, that parses its input and calls one use case. `name` is in kebab-case and one per context: it names its form, `form-create-task`, and its signals, `$createTask`.

| Option | Type | What |
|---|---|---|
| `input` | a zod schema | What it takes. Parsed from its form's signals, what `post` sent, and its path's `:params` by their names, which win. |
| `run` | `(input, props: ActionProps<Modules>) => R` | What it does: one use case. `ActionProps` are `modules`, `actor` and `request`. |

It answers no HTML. Sent by a `<Form>`:

- an input that does not parse answers its errors by field, each painted in the `<FieldError>` of its field;
- an error of the domain of kind `validation`, `conflict`, `not_found` or `forbidden` answers as `_form`, painted at the end of the form;
- once done, it answers the signals of `done`.

Sent by a button, `post` without `form`, its errors are not painted: the POST answers an HTTP error, 400 for an input that does not parse. What it changed is painted again by the regions that listen to its use case's events. An action is callable on its own, `await CreateTaskAction({ … }, props)`, as a test does.

### post

`post(action, options?: PostOptions): string` is the expression that sends an action, for a `data-on:…`: `on('click', post(CompleteTaskAction))`.

| Option | What |
|---|---|
| `params` | Its path's `:params`. Those not given are the page's own. |
| `input` | What the page already knows as it paints, sent with it and not as a signal. |
| `done` | The signals the page takes once it is done, and only then. |
| `form` | Sent by a `<Form>`, which paints its errors. `<Form>` sets it. |

## Forms

`<Form action initial? done? params?>` is a form that sends an action through Datastar. Its signals are its own, under its action's name: `field(CreateTaskAction, 'name')` binds `createTask.name`. Datastar attributes given to it, `data-show`, are written as they are.

| Prop | What |
|---|---|
| `action` | The action it sends. |
| `initial` | What its fields start with, and go back to once the action is done. `null` is none yet. |
| `done` | The other signals of the page it sets once done: `{ [creating.signal]: false }` closes a dialog. |
| `params` | Its action's `:params`, over the page's own. |

`<FieldError name>` paints the errors of a field, as its action's schema names it, `_form` for those of the whole form. A kit's `<Field>` paints its own; a `<FieldError>` is for a field with no control of its own, as a param of the path.

## Signals

Signals are named from the schema of a region or an action, so a name it does not have does not compile.

| Function | Gives | Example |
|---|---|---|
| `field(owner, name)` | A signal's path, for a control's `bind` | `field(TaskRowsRegion, 'search')` is `search`; `field(CreateTaskAction, 'name')` is `createTask.name` |
| `signal(owner, name)` | The signal, for an expression | `signal(CreateTaskAction, 'name')` is `$createTask.name` |
| `set(owner, values)` | The expression that sets them, each as JSON | `set(CreateTaskAction, { priority: 'high' })` is `$createTask.priority = "high"` |

A region's signals are the page's, by their names. An action's are its form's, under its name in camelCase.

## guard

`guard<Modules>(check: (props: PageProps<Modules>) => Response | undefined | Promise<…>): Middleware` makes a guard of pages, a group's middleware: `router.group('', { middleware: signedIn })`. It guards every page, region and action of the group, and their live streams. Answering nothing lets the request go on. A redirect it answers to what Datastar asks for, a region or an action, has the browser load the page again instead, whose guard sends it on. It runs only on a router `pagesAt` made.

## @newt-js/html

| Export | What |
|---|---|
| `Document` | A whole page: `<html>`, its head and its body. Props: `lang`, `title`, `stylesheet`, `datastar`, `live`, and its children. |
| `on(event, expression, modifiers?)` | `data-on:<event>` with its modifiers, to spread: `{...on('input', refresh(Rows), { debounce: '300ms' })}`. Modifiers: `debounce`, `throttle`, `delay`, `once`, `passive`, `capture`, `prevent`, `stop`, `window`, `outside`, `viewtransition`. |
| `onIntersect(expression, { once? })` | `data-on-intersect`: runs as the element comes into view, once by default. |
| `urlLiteral`, `urlComponent` | A URL inside an expression, escaped: what newt uses for `post` and `refresh`. |
| `DATASTAR_VERSION` | The version of Datastar newt serves, pinned. |

## @newt-js/ui-basecoat

The kit pages compose: no HTML nor styles of their own. Nothing outside it names Basecoat.

| Kind | Components |
|---|---|
| Frame | `Page`, `Card`, `Stack`, `Inline`, `Grid` |
| Text | `Heading`, `Text`, `VisuallyHidden`, `Badge`, `Time`, `Avatar`, `EmptyState` |
| Controls | `Button`, `Link`, `Input`, `Select`, `Switch`, `Field`, `Tabs` |
| Tables | `Table`, `TableBody`, `Row`, `Cell` |
| Dialogs | `Dialog`, `dialog(signal)` |

`dialog('creatingTask')` gives `{ signal, open, close }`: the signal's name, and the expressions that open and close it, for `on('click', creatingTask.open)`. `<Dialog of={creatingTask}>` opens while it is true. Controls take `bind`, a path from `field`.

What the kit lacks is made once in `components/ui/<name>/`, its `.tsx` and its `.css`, which reads only the kit's `--ui-*` variables.

## pagesTester

`pagesTester(router, { headers? }): PagesTester`, from `@newt-js/core/http/testing`, reads the pages of a router as a test does.

| Method | What |
|---|---|
| `open(path)` | A page's HTML. Any status but 200 fails, saying it. |
| `answer(path, init?)` | What a request answers, as it is. |
| `region(region, signals?, { params? })` | A region painted on its own, as Datastar asks for it. |
| `item(region, key, signals?, { present?, params? })` | One item painted alone, as a live page asks for it: what it answers, its item, where it goes, or nothing. |
| `action(action, input, { form?, done?, params? })` | An action sent as its form sends it, or as a button with `form: false`: its `status`, its `errors` by field, its `signals` and its `events`. |
| `live(path)` | A page kept open: `repainted(timeoutMs = 1000)` gives what the next event has it paint again, `['task-counts', 'task-rows#<key>']`, and throws if nothing comes in time; `close()` closes it. |

## Datastar's events

To answer Datastar from a route of your own, `@newt-js/core/http` exports what the pages use:

| Export | What |
|---|---|
| `patchElements(html, { selector?, mode? })` | A `datastar-patch-elements` event. `mode`: `outer`, `inner`, `replace`, `prepend`, `append`, `before`, `after`, `remove`. |
| `patchSignals(signals)` | A `datastar-patch-signals` event. |
| `eventStream(...events)` | An SSE `Response` with those events. |
