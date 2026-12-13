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
JSX as \`react-jsx\` and takes \`.tsx\`, the context gets \`pages/layout.tsx\`, the frame of every page, and its open
gives its base its pages once the context is made:

\`\`\`ts
const PAGES_FOLDER = join(import.meta.dir, 'pages')
// …
context.base.pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })
\`\`\`

## Its files

\`\`\`
src/contexts/<context>/pages/
  layout.tsx                  the frame of every page: <Document … live />
  guard.ts                    who may open the pages of its folder
  contacts/                   a page at /contacts; [id]/ is a param
    page.tsx                  the page: reads, and composes
    contact-rows.region.tsx   one region, ContactRows, named 'contact-rows'
    create-contact.action.ts  one action, createContact, which calls one use case
    create-contact.dialog.tsx CreateContactDialog, and its dialog() handle
    contact-row.tsx           a piece of this page alone
  components/
    ui/<name>/<name>.tsx      the context's own component, with its <name>.css: the exception to the kit
    blocks/<name>.tsx         what two pages use, made of the kit and of ui/
    layouts/<name>.tsx        what frames pages
\`\`\`

Make each with the command line: \`newt add page <ctx>/<path>\`, \`newt add region <ctx>/<path> <name>\`,
\`newt add action <ctx>/<path> <name> --calls <module>.<useCase>\`. A file imports what is below it: a page its own
folder and \`components/\`, a block \`ui/\` and other blocks, a component of \`ui/\` other ones; never another page's files.

## What each piece does

- **A page and a region read**: they ask their modules (\`get\`, \`find\`, \`paginate\`…) and change nothing.
- **An action changes**: it calls one use case, which does the rest. It answers its errors by field and its \`done\`.
- **A component paints what it is given**: props in, HTML out. It reads no data and awaits nothing.

## Signals, never by hand

Signals are named from their schemas, so a typo does not compile:

| Write | Not |
|---|---|
| \`<Input bind={field(ContactRows, 'search')} />\` | \`<input data-bind:search />\` |
| \`data-show={signal(createContact, 'kind')}\` | \`data-show="$createContact.kind"\` |
| \`on('click', set(createContact, { kind: 'person' }))\` | \`data-on:click="$createContact.kind = 'person'"\` |
| \`const creating = dialog('creating')\`, \`on('click', creating.open)\` | \`data-signals:creating="false"\` |
| \`post(archiveContact, { input: { id } })\` | \`@post('/_newt/actions/…')\` |

A region's signals are the page's, by their names: \`field(ContactRows, 'search')\` is \`search\`. A form's are its
action's, under its name: \`field(createContact, 'name')\` is \`createContact.name\`, which its \`<Form initial>\`
declares and its done empties.

A region with \`url: true\` keeps its signals in its page's URL, \`/contacts?kind=person&search=ana\`: a link shows
what the one who shared it saw. They come from the URL as text, so its schema takes strings: \`z.enum(['', 'person'])\`,
never a boolean, nor \`z.coerce.boolean()\`, which takes \`false\` as true. One that does not parse, as a link edited by
hand, is left out: the page paints as without it.

A long list comes 50 at a time: its last row, \`<Row {...more(ContactRows, { cursor, search, kind, state })}>\`,
asks as it is seen for the rows after it, which take its place. Put in it what the rows are of, beside the cursor:
once the tabs or the search changed, the rows that come late find it gone, and are not painted. Its values are for
that request alone: the cursor is never a signal of the page, so name the ones the URL keeps, \`url: ['search', 'kind']\`.

## Live

A region that names events, \`on: ['contact.*']\`, is painted again in every page open that shows it once its
context publishes one, in this tab or any other: an action needs to repaint nothing by hand.

A list repaints the one item an event is about, never all of it: mark each item with its key, \`<Row {...item(contact.id)}>\`,
and say the key by event, \`on: { 'contact.*': event => event.payload.id }\`. Each page that shows it asks for that item
alone, with its own signals: its \`render\` gets \`key\` in its props, and paints that one if it is still one it shows,
or none. newt puts it in place of the one the page has, or takes it away. One the page has not goes where
\`item(key, place)\` says: \`{ before: key }\` of the one after it, as the list sorts them, or \`'last'\`; where that one
is not loaded yet, it comes with its page, never twice. Without it, at the top.

The same function says which pages an event is for, with \`(event, page)\`: \`true\` the region whole, \`false\` nothing.
A contact's own page repaints only for its contact: \`(event, page) => event.payload.id === page.params.contactId\`.

What a page gives a region, \`<ContactSheet contactId={params.contactId} />\`, stays with it, on its element: painted
again on its own, live or by \`refresh\`, it asks for itself with it.

Every page open is told of every repaint its events name: of a context whose data is each actor's, check
\`page.actor\` in \`on\`, as \`(event, page) => event.payload.ownerId === page.actor?.userId\`. A page links to another by its whole path, a string, in the kit's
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
const pages = pagesTester(await pagesAt(PAGES_FOLDER, '', { context, authenticate }))
const live = await pages.live('/contacts')
expect((await pages.action(createContact, { kind: 'person', name: ' ' })).errors.name).toBeDefined()
await pages.action(createContact, { kind: 'person', name: 'Ana' })
expect(await live.repainted()).toEqual(['contact-rows'])
expect(await pages.region(ContactRows, { search: 'an' })).toContain('Ana')
\`\`\`
`
