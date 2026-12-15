/** docs/newt/front.md: how a context's app is built, on @newt-js/client and @newt-js/react, with the components the project chose. */
export const FRONT_MD = `# Front: a context's app

A context's screens are pages its backend paints, [pages.md](pages.md), or an app built apart, this guide. Its site's
app path serves one thing: its pages, or an app or files there. An app at a path of its own sits beside its pages.

newt makes no app: build it apart, and give its context's open the folder it is built into, or the address of its dev
server, in \`ContextBase.open\`'s \`apps\`, at a path under its site's app path: \`apps: [{ path: '/', app }]\` for that
path itself, \`{ path: '/spa', app }\` for one of its own. newt tells its pages where it is and where its context's API
is, \`<meta name="newt:app">\` and \`<meta name="newt:api">\`, which \`siteOfPage()\` reads. With an app at its site's
app path, \`newt add page\` refuses the context. Files served as they are, with no app around them, go in \`files:
[{ path: '/docs', folder }]\`.

How an app (\`src/contexts/<context>/app/\`) is built: React, with \`@newt-js/client\` (what the app thinks with),
\`@newt-js/react\` (signals, services and the router in React) and the components the project chose (its kit).
Read it top to bottom once. Building a screen is the last part.

An Angular app takes its components from \`@newt-js/ui\`, newt's own: installed and imported, never copied. Each
component has its entry point (\`import { UiButton } from '@newt-js/ui/button'\`), what they share is in
\`@newt-js/ui/core\` (\`provideUi()\`, \`provideUiI18n()\`, \`UiDarkMode\`), and the root exports nothing. Its styles are
one line, \`@import '@newt-js/ui/styles/nova.css';\`, with no Tailwind in the app. An app with Tailwind 4 imports
\`@newt-js/ui/tailwind/nova.css\` after its own Tailwind instead (README of \`@newt-js/ui\`). The theme is \`--ui-*\`
variables, set again in the app's CSS. The rest of this guide is about React.

newt's lint holds most of this: run it after every change and fix what it says. What it cannot see is marked
**(no lint)**: keep to it all the same.

## The idea

**Every piece of the app has one home, and the home says what it may do.** An app stays easy to change as it grows
because nobody has to guess where something is, or who changed it.

One request for a screen goes down through these, each only talking to the next:

\`\`\`txt
URL           /backoffice/clients?status=active       what a person is looking at
 └ route      app.routes.tsx → features/clients/      which feature answers it
   └ feature  clients.tsx: <Provide ClientsService>   where its state is born and dies
     └ components  read with useValue, call methods   what is painted, and nothing else
       └ service   Store, its api, events             what the screens hold, and what changes it
         └ api     ClientsApi extends Requester       the only talk with the backend
\`\`\`

Going back up, the service's signals change and only the components that read them paint again.

## Where each thing lives

Ask what it is, and take the first answer that fits:

| It is… | It lives in… |
|---|---|
| What a person chose to look at: which thing, which tab, which filters, order or search | **the URL**: a path segment (\`/clients/:clientId\`) or a query param (\`?status=active\`) |
| What only one component needs for a moment: a menu open, a row unfolded, a draft | **\`useState\`** in that component, or its closest ancestor if two need it |
| What a feature's screens show, from the backend, and how it changes: a list, a form being filled | **the feature's service**, provided at the lowest component that holds all who use it; a list in a \`ListStore\`, a form in a \`FormStore\` |
| What the whole app needs: the session, the user and permissions | **\`services/<name>/\`**, the app's own |
| That something changed, which another feature shows | **an event** on the \`EventBus\`, named as the backend's (\`client.updated\`) |
| A request to the backend | **\`<feature>.api.ts\`**, beside its service |
| How something looks | **the kit**, composed; what is reused, in \`components/blocks/\` or \`components/layouts/\`; in the end, with a person's approval, \`components/ui/\` |

The URL comes first on purpose. A screen whose state is in the address can be shared, kept, opened in another
tab and gone back to (no lint).

## The map

\`\`\`txt
app/
  index.html           the page Bun builds; it loads main.tsx
  main.tsx             mounts the app, imports the kit's theme; sets Requester.baseUrl to siteOfPage().api
  app.tsx              <Router basename={siteOfPage().app}> around the routes, and the app's providers
  app.routes.tsx       the shell's route, and one lazy route per feature
  base.ts              where the backend serves the app, and its API, when main.tsx and app.tsx share them
  pages/               the frame and the errors, with no state: shell/, not-found/
  features/<feature>/  one folder per part of the business: clients, sessions, home…
  services/<name>/     what belongs to the whole app
  guards/              who may see which routes: a \`Guard\` with the app's own rule
  components/          the app's own components, only what is reused
    ui/<name>/         what looks its own way: the one place with class names, with a person's approval
    blocks/<name>/     pieces reused on several screens, made of the kit and ui/
    layouts/<name>/    the structures of screens, made of the kit and ui/
\`\`\`

Nothing else goes at the root. An app imports its own files, the project's shared UI (\`ui\` in the lint's config),
and only types from its context's modules (their \`index.ts\`) and from newt: never the server's code. A feature is
never reached by an import from outside it: only \`lazy()\`, in \`app.routes.tsx\`.

A feature, with everything it may hold:

\`\`\`txt
features/clients/
  clients.tsx              its root: <Provide services={[ClientsService]}> and its routes
  clients.routes.tsx       its own routes: clients/:clientId, clients/new
  clients.state.ts         the state's shape and its first value
  clients.service.ts       the state, and what changes it
  clients.api.ts           its requests
  clients-list/            a part of clients.tsx, in a folder of its own
    clients-list.tsx
    clients-list-row/      a part of clients-list.tsx, inside its folder
      clients-list-row.tsx
\`\`\`

- **Names say where a file lives.** Everything inside a folder is named after it (\`clients-list/\`).
- **Every component has a folder of its own**, named as it, even before it splits; its parts go inside it. A
  component that grows splits by adding a file, never by moving one.
- **A feature has no \`components/\` of its own, and imports no other feature.** Features hear each other through events.
- **\`pages/\` holds no state.** Anything that shows the business is a feature, however small; the home too.

## The layers

### URL and routes

- **\`<Router basename>\`** (from \`@newt-js/react\`) in \`app.tsx\` starts every route and link at the app's path.
  Routes come from \`react-router\`.
- **The shell wraps every page.** \`pages/shell/shell.tsx\` is a layout route: the frame around
  \`<Suspense><Outlet /></Suspense>\`. A feature never imports it.
- **Every feature is lazy**, with \`lazy()\` in \`app.routes.tsx\`: nobody downloads what they do not open.
- **A private part is a layout route with a guard.** \`guards/signed-in.tsx\` renders
  \`<Guard allows={session.signedIn} otherwise="/sign-in" />\` with a signal of \`services/session/\`; who is sent away
  comes back through \`?next=\`. A guard only hides: the backend is what refuses the data.
- **\`useQueryParam(name)\`** reads one query param and sets it; \`null\` or \`''\` takes it out. Its value is a word a
  person reads (\`?status=active\`, never \`?s=1\`), named as the API's filter (no lint). A search is set when the person
  stops typing or submits, never on every key (no lint).

### Services and state

- **A service is a class built with no arguments.** It gets what it needs with \`inject(Other)\`, holds its state in a
  \`Store\`, and hands parts of it out as read-only signals with \`select\`, as fields.
- **A service is shaped by its screens, not by the business (no lint).** The rules of the business are the backend's.
- **A service never reads the URL (no lint).** The component reads it and passes it to a method: \`load({ status })\`.
- **Its constructor only sets up (no lint).** It loads when a component calls it, and \`load()\` may run twice:
  StrictMode does that in development.
- **A list is a \`ListStore\`, a form a \`FormStore\`**, as fields of the service:
  - \`new ListStore((filters, cursor) => this.api.list({ ...filters, cursor }))\` pages as the backend pages.
    \`load(filters)\` starts again, \`more()\` adds the next page, and an answer that comes after a newer load is
    dropped. There are no page numbers: a list goes on with "load more" or a virtual scroll.
  - \`new FormStore(schema, initial)\` holds the values and what is wrong with them. \`submit(values => this.api.create(values))\`
    checks them with the schema first (zod, or any Standard Schema), and shows by field what the backend found wrong.
    The schema is the app's own: copy the module's rules into it, never import the backend. A control takes its
    field with \`useFormField(form, 'name')\`.
- **It is provided where its part of the screen is.** \`<Provide services={[ClientsService]}>\` gives that part its
  own instance, released (\`dispose\`) when it goes away. A service nobody provides is one for the whole app.

### Backend and events

- **Only \`<feature>.api.ts\` talks to the backend.** It is a class extending \`Requester\`, with its \`path\` and one
  method per request. A failed request is an \`ApiError\` (\`status\`, \`message\`, \`code\`, and \`issues\` by field).
- **What another feature must know is an event (no lint).** The service that changed something emits it
  (\`this.events.emit('client.updated', { id })\`); those that show it listen with \`on\`, stop in their \`dispose\`,
  and load again. A payload is JSON: ids, and little else.

### Components

- **A component paints what a service holds and calls its methods.** No requests, no rules.
- **It reads a signal with \`useValue\`**, which paints it again when, and only when, that signal changes. Reading
  \`.value\` while rendering gives a value that never repaints; \`.value\` belongs in a handler, an effect or a service.

### How it looks

The app composes the kit and never styles it. Outside \`components/ui/\` it writes:
- no \`className\`, \`class\` nor \`style\`, not even inside an \`attributes\` handed to a component;
- no element of the browser's own (\`div\`, \`h1\`, \`p\`…): a box, a heading and a text are the kit's;
- no tool that makes class names (\`cn\`, \`clsx\`…), and no stylesheet but the kit's theme, in \`main.tsx\`.

So every screen looks the same. When something is missing, take the first step that solves it:

1. **A component of the kit as it is**, with its own props: spacing, alignment and variants are props, not classes.
2. **What is reused, composed**, in \`components/\`: a structure of screens (a list page, a detail page) in
   \`components/layouts/\`, any other piece (a form, a field) in \`components/blocks/\`. Both are made of the kit
   and of \`components/ui/\`, and style nothing. Look there before building a screen.
3. **A component with a look of its own**, in \`components/ui/\`: the last resort, made only with the explicit
   approval of a person, asked for before it is written (no lint). It follows the kit's look. Its doc comment says,
   on a line \`Why: …\`, why nothing of the kit composes it.

\`components/\` holds only what is reused (no lint). A piece used on one screen stays in its feature, however
general it looks; when it comes back on a second screen, move it to \`blocks/\` or \`layouts/\` and build both with
it, after proposing its shape to whoever asked. None is made ahead of need, and DRY is not taken to the extreme: two
screens that look alike are not yet a reason to share one piece.

Each kind reaches only those below it: \`ui/\` imports the kit alone; \`blocks/\` and \`layouts/\` the kit and
\`ui/\`, never each other. A layout that needs a block takes it as a child, from the feature that uses both. What
several apps share goes in the project's shared UI (\`ui\` in the lint's config).

## Growing

A piece that grows is split before it is hard to read. The lint stops these:

| Piece | Limit |
|---|---|
| Component file | 100 lines |
| JSX | nested 4 deep |
| Component | 1 \`useService\`, 3 \`useValue\` |
| Service | 150 lines, 7 public methods, 3 \`inject()\` |

- **A component that grows** gets a part split out, in a folder inside its own, named after it.
- **A component that reads many values** gets one \`computed\` from its service, holding what it shows.
- **A service that grows** is split by part of the screen, each provided where it is.
- **A service that injects too much** depends on too much. Let an event tell it instead.

## Building a screen

For a list of clients filtered by status, from the outside in:

1. **Its address.** \`/clients?status=active\`: the route in \`app.routes.tsx\`, lazy, and the filter as a query param.
2. **Its requests**, in \`clients.api.ts\`:

   \`\`\`ts
   export class ClientsApi extends Requester {

     protected readonly path = '/clients'

     list(params: { status?: string | undefined, cursor?: string | undefined }) {
       return this.get<Page<ClientDTO>>('', params)
     }

   }
   \`\`\`

3. **Its service**, holding what the screen shows:

   \`\`\`ts
   export class ClientsService {

     private readonly api = inject(ClientsApi)
     readonly list = new ListStore<ClientDTO, { status?: string | undefined }>(
       (filters, cursor) => this.api.list({ ...filters, cursor }),
     )

   }
   \`\`\`

4. **Its root**, which gives the screen the service: \`clients.tsx\` renders
   \`<Provide services={[ClientsService]}>\` around its routes.
5. **Its components**, reading the URL and the service, composed of the kit:

   \`\`\`tsx
   export function ClientsList() {
     const clients = useService(ClientsService)
     const items = useValue(clients.list.items)
     const [status] = useQueryParam('status')
     useEffect(() => {
       void clients.list.load({ status: status ?? undefined })
     }, [clients, status])
     return items.map(client => <ClientsListRow key={client.id} client={client} />)
   }
   \`\`\`

6. **Its edges.** If it changes what another feature shows, emit the event. If the lint says it grew, split it.
7. **Check it.** Run the lint, the types and the tests, then open it in the browser at its address.
`
