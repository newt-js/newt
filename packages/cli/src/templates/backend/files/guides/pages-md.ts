/** docs/newt/pages.md: a context's pages, painted on the server with the kit and Datastar. */
export const PAGES_MD = `# Pages

A context's screens are pages its backend paints, this guide, or an app built apart, [front.md](front.md). Its site's
app path serves one thing: its pages, or an app or files there. An app or files at a path of their own sit beside its
pages, as \`ContextBase.open\`'s \`apps: [{ path: '/spa', app }]\` or \`files: [{ path: '/docs', folder }]\`. A context
with an app or files at its site's app path has no pages, and \`newt add page\` refuses it.

Pages are painted on the server: JSX that is HTML, never React; Datastar for what changes in the browser; and a kit of
components, \`@newt-js/ui-basecoat\`, for how they look. A page is a composition of the kit's components: it writes no
HTML of its own and no styles.

Each \`.tsx\` of pages starts with \`/** @jsxImportSource @newt-js/html */\`: its JSX is HTML, whatever JSX the
backend's other \`.tsx\` are, a React app's too. Never set \`jsxImportSource\` in tsconfig.json: \`newt add page\` warns
when it is. Pages written before, without it: \`bun run lint --fix\` writes it.

The first \`newt add page\` does all a context's pages need, and the next ones leave it as it is: the backend's
package.json takes \`@newt-js/ui-basecoat\` and \`@newt-js/html\` (then \`bun install\`), its tsconfig.json compiles
JSX as \`react-jsx\` and takes \`.tsx\`, the context gets \`pages/<context>.pages.ts\`, which registers each page, and
its open gives its base its pages, registered, once the context is made:

\`\`\`ts
const PAGES_FOLDER = join(import.meta.dir, 'pages')
// …
const pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
registerWsPages(pages)
context.base.pages = pages
\`\`\`

## Routes

Pages are routes, registered as a module's are: \`pagesAt\` gives the pages' router, and each page is a group of it,
at its path, with what it is made of under it. A page and a region are GETs, an action a POST; anything else is refused
as it is registered. Who may see them is a guard, a group's middleware:

\`\`\`ts
// pages/ws.pages.ts
export function registerWsPages(router: HttpRouter): void {
  const app = router.group('', { middleware: signedIn })
  registerContactsPage(app.group('/contacts'))
  registerContactPage(app.group('/contacts/:contactId'))
}

// pages/contacts/contacts.page.routes.ts
export function registerContactsPage<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', ContactsPage)
  page.get('/rows', ContactRowsRegion)
  page.get('/counts', ContactCountsRegion)
  page.post('', CreateContactAction)
}

// pages/contact/contact.page.routes.ts
export function registerContactPage<Path extends string>(page: HttpGroup<Path>): void {
  page.get('', ContactPage)
  page.get('/sheet', ContactSheetRegion)
  page.post('/archive', ArchiveContactAction)
  page.post('/rename', RenameShownContactAction)
}
\`\`\`

A guard is \`guard(check)\`: \`signedIn = guard(({ actor }) => actor ? undefined : Response.redirect('/sign-in'))\`. A
redirect it answers to what Datastar asks for, a region or an action, has the page loaded again, whose guard sends it on.

Each page paints its whole document, its layout too: \`<Document lang="en" title="…" stylesheet={stylesheet}
datastar={datastar} live={live}>\`, with what its props give. A frame that pages share is a component of
\`components/layouts/\`. At its path with \`?newt-live\`, a page is its live stream, behind the same guard.

A region is painted at its GET, an action answers at its POST: a region painted, or an action sent, that no page's routes
register is an error that says where to register it. Names are one per context: two regions, or two actions, of the
same name are an error as they are registered.

## Its files

Folders are how a page is made: a page is a folder, and each piece it paints is a folder in it, named as it, with its
own pieces inside. An action is beside what sends it.

\`\`\`
src/contexts/<context>/pages/
  ws.pages.ts                         registerWsPages: each page, at its path, behind its guard
  signed-in.ts                        the guard its groups take
  contacts/                           the page at /contacts
    contacts.page.tsx                 ContactsPage: reads, and composes its document
    contacts.page.routes.ts           registerContactsPage: the page, its regions, its actions
    contact-rows/
      contact-rows.region.tsx         ContactRowsRegion, named 'contact-rows'
      contact-row/contact-row.tsx     a piece of the rows alone
    create-contact/
      create-contact.dialog.tsx       CreateContactDialog, and its dialog() handle
      create-contact.action.ts        CreateContactAction, named 'create-contact', which calls one use case
  contact/                            the page at /contacts/:contactId
    contact.page.tsx
    contact.page.routes.ts
    archive-contact.action.ts         used by its page, and by a row of contacts, by the object
  components/
    ui/<name>/<name>.tsx              the context's own component, with its <name>.css: the exception to the kit
    blocks/<name>.tsx                 what two pages use, made of the kit and of ui/
    layouts/<name>.tsx                what frames pages
\`\`\`

Make each with the command line: \`newt add page <ctx>/<page> [--path /contacts/:contactId]\`,
\`newt add region <ctx>/<page>/…/<region> [--path /rows]\`, \`newt add action <ctx>/<page>/…/<action> --calls
<module>.<useCase>\`, \`newt add dialog <ctx>/<page>/…/<dialog>\`, \`newt add form <ctx>/<page>/…/<form> --action
<action>\`: each registers what it makes. A file imports what is below it, what a folder above it holds, and
\`components/\`; never what is inside another branch. What two branches use goes up to the folder they share, or into
\`components/\`.

## What each piece does

- **A page and a region read**: they ask their modules (\`get\`, \`find\`, \`paginate\`…) and change nothing.
- **An action changes**: it calls one use case, which does the rest. It answers its errors by field and its \`done\`.
- **A component paints what it is given**: props in, HTML out. It reads no data and awaits nothing.

## Signals, never by hand

Signals are named from their schemas, so a typo does not compile:

| Write | Not |
|---|---|
| \`<Input bind={field(ContactRowsRegion, 'search')} />\` | \`<input data-bind:search />\` |
| \`data-show={signal(CreateContactAction, 'kind')}\` | \`data-show="$createContact.kind"\` |
| \`on('click', set(CreateContactAction, { kind: 'person' }))\` | \`data-on:click="$createContact.kind = 'person'"\` |
| \`const creating = dialog('creating')\`, \`on('click', creating.open)\` | \`data-signals:creating="false"\` |
| \`post(ArchiveContactAction, { params: { contactId } })\` | \`@post('/contacts/…/archive')\` |

A region's signals are the page's, by their names: \`field(ContactRowsRegion, 'search')\` is \`search\`. A form's are
its action's, under its name: \`field(CreateContactAction, 'name')\` is \`createContact.name\`, which its \`<Form
initial>\` declares and its done empties.

An action's URL is where its page's routes register it: \`post(action)\` fills its \`:params\` from the page it is sent
from, or from \`params\`, as a row of contacts sends a contact's: \`post(ArchiveContactAction, { params: { contactId:
contact.id } })\`. They reach its input by their names, \`{ contactId }\`: the URL is the one place they come from.

A region with \`url: true\` keeps its signals in its page's URL, \`/contacts?kind=person&search=ana\`: a link shows
what the one who shared it saw. They come from the URL as text, so its schema takes strings: \`z.enum(['', 'person'])\`,
never a boolean, nor \`z.coerce.boolean()\`, which takes \`false\` as true. One that does not parse, as a link edited by
hand, is left out: the page paints as without it.

A long list comes 50 at a time: its last row, \`<Row {...more(ContactRowsRegion, { cursor, search, kind, state })}>\`,
asks as it is seen for the rows after it, which take its place. Put in it what the rows are of, beside the cursor:
once the tabs or the search changed, the rows that come late find it gone, and are not painted. Its values are for
that request alone: the cursor is never a signal of the page, so name the ones the URL keeps, \`url: ['search', 'kind']\`.

## Live

A region that names events, \`on: ['contact.*']\`, is painted again in every page open that shows it once its
context publishes one, in this tab or any other, on any instance that shares a ValkeyCluster: an action needs to repaint
nothing by hand.

A list repaints the one item an event is about, never all of it: mark each item with its key, \`<Row {...item(contact.id)}>\`,
and say the key by event, \`on: { 'contact.*': event => event.payload.id }\`. Each page that shows it asks for that item
alone, with its own signals: its \`render\` gets \`key\` in its props, and paints that one if it is still one it shows,
or none. newt puts it in place of the one the page has, or takes it away. One the page has not goes where
\`item(key, place)\` says: \`{ before: key }\` of the one after it, as the list sorts them, or \`'last'\`; where that one
is not loaded yet, it comes with its page, never twice. Without it, at the top.

The same function says which pages an event is for, with \`(event, page)\`: \`true\` the region whole, \`false\` nothing.
A contact's own page repaints only for its contact: \`(event, page) => event.payload.id === page.params.contactId\`.

A region at a page with params is painted at its own GET with them, \`/contacts/<id>/sheet\`, and its \`params\`
have them. What a page gives it beside them, \`<ContactSheetRegion mode="edit" />\`, stays with it, on its element:
painted again on its own, live or by \`refresh\`, it asks for itself with it.

Every page open is told of every repaint its events name: of a context whose data is each actor's, check
\`page.actor\` in \`on\`, as \`(event, page) => event.payload.ownerId === page.actor?.userId\`. Once its instance may
have missed events, as its cluster connects again, every page open on it is told to repaint its live regions (those
with \`on\`) whole, without asking \`on\`.
A page links to another by its whole path, a string, in the kit's
\`<Link>\`: \`\` <Link href={\`/contacts/\${contactId}\`}> \`\`, as Links says.

## The kit, and the exception

Compose \`Page\`, \`Card\`, \`Stack\`, \`Inline\`, \`Grid\`, \`Table\`, \`Field\`, \`Input\`, \`Select\`, \`Switch\`,
\`Tabs\`, \`Link\`, \`Avatar\`, \`EmptyState\`, \`Time\`, \`Button\`, \`Badge\`, \`Dialog\`, \`Heading\`, \`Text\`. Nothing outside the kit names Basecoat: no class of its, no
\`basecoat-css\`, none of its variables.

When the kit has not what a page needs, make it once in \`components/ui/<name>/\`: its \`.tsx\`, with a \`Why:\` line
in its comment that a person approved, and its \`.css\`, which reads only the kit's \`--ui-*\` variables. Then reuse it.

## Links

A link is a string: the page's whole path, its site's app path in it. Of a context at \`/\`, \`/contacts\` and
\`\` \`/contacts/\${contact.id}\` \`\`; of one at \`/sales\`, \`/sales/orders\` and \`\` \`/sales/orders/\${order.id}\` \`\`.
\`newt add page\` prints it whole when the context's open writes its site as it is, \`site: { app: '/sales', … }\`.
A site made by \`siteOf\` is at \`/<context>\` unless \`<CONTEXT>_HOST\` or \`<CONTEXT>_APP\` say otherwise: moved, its
links are written again.

A param that is not an id newt makes, as a slug or a name, goes through \`encodeURIComponent\`:
\`\` \`/tags/\${encodeURIComponent(tag.name)}\` \`\`.

Nothing checks a link as it compiles: a test that opens it finds a page moved or gone.

A backend with a \`pages.gen.ts\` of before deletes it, and writes each \`href(…)\` as its string:
\`href('/contacts/:id', { id })\` is \`\` \`/contacts/\${id}\` \`\`.

## Tests

\`\`\`ts
const router = await pagesAt(PAGES_FOLDER, '', { context, authenticate })
registerWsPages(router)
const pages = pagesTester(router)
const live = await pages.live('/contacts')
expect((await pages.action(CreateContactAction, { kind: 'person', name: ' ' })).errors.name).toBeDefined()
await pages.action(CreateContactAction, { kind: 'person', name: 'Ana' })
expect(await live.repainted()).toEqual(['contact-rows'])
expect(await pages.region(ContactRowsRegion, { search: 'an' })).toContain('Ana')
expect(await pages.region(ContactSheetRegion, {}, { params: { contactId } })).toContain('Ana')
\`\`\`
`
