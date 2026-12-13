import { DATASTAR_FILE }      from '@newt-js/html'
import { DATASTAR_VERSION }   from '@newt-js/html'
import { Html }               from '@newt-js/html'
import { afterEach }          from 'bun:test'
import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
import { mkdtemp }            from 'node:fs/promises'
import { rm }                 from 'node:fs/promises'
import { tmpdir }             from 'node:os'
import { join }               from 'node:path'
import { z }                  from 'zod'
// --------------------------------------------------------
import { MemoryCluster }      from '../../../../application/cluster/memory-cluster/memory-cluster'
import { BoundedContext }     from '../../../../application/context/bounded-context/bounded-context'
import { ContextBase }        from '../../../../application/context/context-base/context-base'
import type { Authenticator } from '../../../../application/http/session'
import { Platform }           from '../../../../application/platform/platform/platform'
import { currentActor }       from '../../../../domain/actor/actor'
import { Module }             from '../../../../domain/module/module/module'
import { MemoryDatabase }     from '../../../database/memory/memory-database/memory-database'
import type { ActionProps }   from '../action/action'
import { action }             from '../action/action'
import { guard }              from '../guard/guard'
import { page }               from '../page/page'
import type { RegionProps }   from '../region/region'
import { item }               from '../region/region'
import { region }             from '../region/region'
import { pagesAt }            from './pages-at'

const folders: string[] = []

afterEach(async () => {
  for (const each of folders.splice(0)) {
    await rm(each, { recursive: true })
  }
})

/** A folder of files: each one's path, and what it says. */
async function folderOf(files: Record<string, string>): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'newt-pages-'))
  folders.push(folder)
  for (const [file, code] of Object.entries(files)) {
    await Bun.write(join(folder, file), code)
  }
  return folder
}

const painting = (text: string) => page(() => new Html(text))

/** Who asks, as the header x-user says. */
const byHeader: Authenticator = async request => request.headers.get('x-user') ? { userId: request.headers.get('x-user')! } : null

/** A guard that sends whoever is not signed in to sign in. */
const signedIn = guard(({ actor }) => actor ? undefined : new Response('sign in', { status: 302, headers: { location: '/sign-in' } }))

/** A context of these modules. */
function contextOf(modules: Record<string, (base: ContextBase) => Module> = {}): BoundedContext {
  class Ws_Context extends BoundedContext {
    constructor(base: ContextBase) {
      super('ws', base, Object.fromEntries(Object.entries(modules).map(([name, make]) => [name, make(base)])))
    }
  }
  return new Ws_Context(new ContextBase({ name: 'ws', platform: new Platform({ cluster: new MemoryCluster() }), database: new MemoryDatabase() }))
}

const fromDatastar = { 'datastar-request': 'true' }

describe('pagesAt', () => {
  test('a page answers HTML where it is registered, its params given; what is not registered is none of it', async () => {
    const router = await pagesAt(import.meta.dir, '')
    router.get('/', painting('<h1>home</h1>'))
    const contacts = router.group('/contacts')
    contacts.get('', painting('<h1>contacts</h1>'))
    router.group('/contacts/:contactId').get('', page(({ params }) => new Html(`<h1>${params.contactId}</h1>`)))
    const at = async (path: string) => router.answer(new Request(`http://ws.test${path}`))

    const home = (await at('/'))!
    expect(home.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(await home.text()).toBe('<h1>home</h1>')
    expect(await (await at('/contacts'))!.text()).toBe('<h1>contacts</h1>')
    expect(await (await at('/contacts/c-1'))!.text()).toBe('<h1>c-1</h1>')
    expect(await at('/contacts/c-1/more')).toBeNull()
    expect(() => router.post('/x', painting('x'))).toThrow('A page is a GET')
  })

  test('under a prefix, its root page answers at the prefix', async () => {
    const router = await pagesAt(import.meta.dir, '/auth')
    router.get('', painting('auth'))
    router.get('/sign-in', painting('sign in'))

    expect(await (await router.answer(new Request('http://ws.test/auth')))!.text()).toBe('auth')
    expect(await (await router.answer(new Request('http://ws.test/auth/sign-in')))!.text()).toBe('sign in')
  })

  test('a page that answers a Response of its own answers it as it is', async () => {
    const router = await pagesAt(import.meta.dir, '')
    router.get('/', page(() => Response.redirect('http://ws.test/contacts', 302)))

    expect((await router.answer(new Request('http://ws.test/')))!.status).toBe(302)
  })

  test('a guard is a middleware of its group: what it answers is the answer, and each page runs as who asks', async () => {
    const router = await pagesAt(import.meta.dir, '', { authenticate: byHeader })
    router.get('/', painting('home'))
    router.group('/contacts', { middleware: signedIn }).get('', page(({ actor }) => new Html(`${actor!.userId} as ${currentActor().userId}`)))
    const at = (path: string, user?: string) => router.answer(new Request(`http://ws.test${path}`, { headers: user ? { 'x-user': user } : {} }))!

    const away = await at('/contacts')
    expect([away.status, away.headers.get('location')]).toEqual([302, '/sign-in'])
    expect(await (await at('/contacts', 'ana')).text()).toBe('ana as ana')
    expect(await (await at('/')).text()).toBe('home')
  })

  test('every page and guard is given the modules of its context, published or not', async () => {
    class Contact_Module extends Module {
      list = async () => 'Ana, Luis'
    }
    const router = await pagesAt(import.meta.dir, '', { context: contextOf({ contact: base => new Contact_Module('contact', base) }) })
    const known = guard(({ modules }) => modules.contact ? undefined : new Response('no modules', { status: 500 }))
    router.group('', { middleware: known }).get('/', page<{ contact: Contact_Module }>(async ({ modules }) => new Html(await modules.contact.list())))

    expect(await (await router.answer(new Request('http://ws.test/')))!.text()).toBe('Ana, Luis')
  })

  test('its styles are one stylesheet, at a path that changes with what they say, which every page is told', async () => {
    const folder = await folderOf({ 'base.css': '.btn { color: red }', 'mine.css': '.mine { color: blue }' })
    const router = await pagesAt(folder, '/auth', { styles: [join(folder, 'base.css'), join(folder, 'mine.css')] })
    router.get('', page(({ stylesheet }) => new Html(`<link href="${stylesheet}">`)))
    const at = (path: string) => router.answer(new Request(`http://ws.test${path}`))!
    const href = () => at('/auth').then(async painted => /href="([^"]+)"/.exec(await painted.text())![1]!)

    const first = await href()
    expect(first).toMatch(/^\/auth\/_newt\/styles\/\w+\.css$/)
    const css = await at(first)
    expect([css.headers.get('content-type'), css.headers.get('cache-control')]).toEqual(['text/css; charset=utf-8', 'public, max-age=31536000, immutable'])
    expect(await css.text()).toBe('.btn { color: red }\n.mine { color: blue }')
    await Bun.sleep(5)
    await Bun.write(join(folder, 'mine.css'), '.mine { color: green }')
    expect(await href()).not.toBe(first)
    expect(await (await at(await href())).text()).toContain('green')
    const gzipped = (await router.answer(new Request(`http://ws.test${await href()}`, { headers: { 'accept-encoding': 'gzip, br' } })))!
    expect([gzipped.headers.get('content-encoding'), gzipped.headers.get('vary')]).toEqual(['gzip', 'accept-encoding'])
    expect(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(await gzipped.arrayBuffer())))).toBe('.btn { color: red }\n.mine { color: green }')
    expect((await at(first)).headers.get('cache-control')).toBe('no-cache')
  })

  test('the kit\'s styles come first, then those of each component of components/ui/, then the rest; no other CSS of the pages', async () => {
    const folder = await folderOf({
      'kit.css': '.kit {}',
      'components/ui/kind-card/kind-card.css': '.kind-card {}',
      'components/ui/avatar/avatar.css': '.avatar {}',
      'contacts/stray.css': '.stray {}',
      'more.css': '.more {}',
    })
    const router = await pagesAt(folder, '', { ui: { name: 'kit', styles: [join(folder, 'kit.css')] }, styles: [join(folder, 'more.css')] })
    router.get('/', page(({ stylesheet }) => new Html(`<link href="${stylesheet}">`)))
    const href = /href="([^"]+)"/.exec(await (await router.answer(new Request('http://ws.test/')))!.text())![1]!

    expect(await (await router.answer(new Request(`http://ws.test${href}`)))!.text()).toBe('.kit {}\n.avatar {}\n.kind-card {}\n.more {}')
  })

  test('Datastar is served at a path with its version, as it was released, and every page is told where', async () => {
    const router = await pagesAt(import.meta.dir, '/auth')
    router.get('', page(({ datastar }) => new Html(`<script src="${datastar}"></script>`)))
    const at = (path: string) => router.answer(new Request(`http://ws.test${path}`))!

    const src = /src="([^"]+)"/.exec(await (await at('/auth'))!.text())![1]!
    expect(src).toBe(`/auth/_newt/datastar@${DATASTAR_VERSION}.js`)
    const bundle = (await at(src))!
    expect([bundle.headers.get('content-type'), bundle.headers.get('cache-control')]).toEqual(['text/javascript; charset=utf-8', 'public, max-age=31536000, immutable'])
    expect(await bundle.text()).toBe(await Bun.file(DATASTAR_FILE).text())
  })

  test('a region is painted in its page with its id, and again on its own where it is registered, behind its group\'s guard', async () => {
    class Contact_Module extends Module {
      list = async (search: string) => ['Ana', 'Luis'].filter(name => name.toLowerCase().includes(search)).join(', ')
    }
    type Modules = { contacts: Contact_Module }
    const RowsRegion = region('contact-rows', {
      signals: z.object({ search: z.string().default('') }),
      render: async ({ search }, { modules, actor }: RegionProps<Modules>) => new Html(`<tbody>${await modules.contacts.list(search)} for ${actor?.userId}</tbody>`),
    })
    const router = await pagesAt(import.meta.dir, '', { context: contextOf({ contacts: base => new Contact_Module('contacts', base) }), authenticate: byHeader })
    const contacts = router.group('/contacts', { middleware: signedIn })
    contacts.get('', page(async () => new Html(`<table>${await RowsRegion({})}</table>`)))
    contacts.get('/rows', RowsRegion)
    const at = (path: string, user?: string) => router.answer(new Request(`http://ws.test${path}`, { headers: { ...fromDatastar, ...user ? { 'x-user': user } : {} } }))!
    const again = (signals: string, user = 'ana') => at(`/contacts/rows?datastar=${encodeURIComponent(signals)}`, user)

    expect(await (await router.answer(new Request('http://ws.test/contacts', { headers: { 'x-user': 'ana' } })))!.text()).toStartWith('<table><tbody id="contact-rows"')
    const painted = (await again('{"search":"lu","other":true}'))!
    expect(painted.headers.get('content-type')).toBe('text/event-stream')
    expect(await painted.text()).toBe('event: datastar-patch-elements\ndata: elements <tbody id="contact-rows">Luis for ana</tbody>\n\n')
    // Its guard sends whoever is not signed in to sign in: asked for by Datastar, the browser loads its page again.
    const away = (await at('/contacts/rows'))!
    expect([away.status, away.headers.get('content-type')]).toEqual([200, 'text/event-stream'])
    expect(await away.text()).toContain('window.location.reload()')
    expect((await again('{"search":'))!.status).toBe(400)
    expect((await again('{"search":3}'))!.status).toBe(400)
  })

  test('a region that keeps its signals in the URL is painted from its query, and its page tells the browser to start with them and say them there', async () => {
    const RowsRegion = region('rows', {
      url: true,
      signals: z.object({ search: z.string().max(10).default(''), kind: z.enum(['', 'person']).catch('') }),
      render: ({ search, kind }) => new Html(`<tbody>${search.length} ${kind}</tbody>`),
    })
    const router = await pagesAt(import.meta.dir, '')
    router.get('/', page(async () => new Html(`<html><body><table>${await RowsRegion({})}</table></body></html>`)))
    router.get('/rows', RowsRegion)
    router.get('/plain', painting('<html><body>plain</body></html>'))
    const text = async (path: string) => (await router.answer(new Request(`http://ws.test${path}`)))!.text()

    const painted = await text(`/?search=${encodeURIComponent('a"<b')}&kind=robot&other=1`)
    expect(painted).toContain('>4 </tbody>')
    const [, signals] = /<body data-signals="([^"]*)"/.exec(painted)!
    expect(JSON.parse(signals!.replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&amp;', '&'))).toEqual({ search: 'a"<b', kind: '' })
    const [, effect] = /data-effect="([^"]*)"/.exec(painted)!
    expect(effect).toContain('String($search ?? \'\') === &quot;&quot; ? query.delete(&quot;search&quot;) : query.set(&quot;search&quot;, $search)')
    expect(await text('/?kind=person')).toContain('>0 person</tbody>')
    expect(await text(`/?search=${'x'.repeat(11)}&kind=person`)).toContain('>0 person</tbody>')
    expect(await text('/plain')).toBe('<html><body>plain</body></html>')
  })

  test('a region asked for one item paints it alone: instead of the one the page has, at the top, or taken away', async () => {
    const NAMES: Record<string, string> = { a1: 'Ana', l2: 'Luis' }
    const RowsRegion = region('rows', {
      signals: z.object({ search: z.string().default('') }),
      render: ({ search }, { key }) => new Html(`<ul>${Object.entries(NAMES)
        .filter(([id, name]) => (key === undefined || id === key) && name.includes(search))
        .map(([id, name]) => `<li data-item="${item(id)['data-item']}">${name}</li>`).join('')}</ul>`),
    })
    const router = await pagesAt(import.meta.dir, '')
    router.get('/rows', RowsRegion)
    const text = async (query: string) => (await router.answer(new Request(`http://ws.test/rows?${query}`)))!.text()
    const signals = (search: string) => `datastar=${encodeURIComponent(JSON.stringify({ search }))}`

    expect(await text(`key=a1&present&${signals('')}`)).toBe('event: datastar-patch-elements\ndata: selector #rows > [data-item="a1"]\ndata: elements <li data-item="a1">Ana</li>\n\n')
    expect(await text(`key=l2&${signals('')}`)).toBe('event: datastar-patch-elements\ndata: selector #rows\ndata: mode prepend\ndata: elements <li data-item="l2">Luis</li>\n\n')
    expect(await text(`key=a1&present&${signals('Lu')}`)).toBe('event: datastar-patch-elements\ndata: selector #rows > [data-item="a1"]\ndata: mode remove\ndata: elements \n\n')
    expect(await text(`key=a1&${signals('Lu')}`)).toBe('')
    expect(await text(signals(''))).toContain('<li data-item="a1">Ana</li><li data-item="l2">Luis</li>')
  })

  test('a region at a path with params is painted with them, those of the page it is in; what a page gives it stays', async () => {
    const SheetRegion = region('sheet', {
      on: ['contact.updated'],
      signals: z.object({ name: z.string().default('none') }),
      render: ({ name }, { params }) => new Html(`<section>${params.contactId} ${name}</section>`),
    })
    const router = await pagesAt(import.meta.dir, '', { context: contextOf() })
    const contact = router.group('/contacts/:contactId')
    contact.get('', page(async () => new Html(`${await SheetRegion({ name: 'Ana' })}`)))
    contact.get('/sheet', SheetRegion)
    const text = async (path: string) => (await router.answer(new Request(`http://ws.test${path}`)))!.text()
    const pinned = encodeURIComponent(JSON.stringify({ name: 'Ana' }))

    const painted = await text('/contacts/c-1')
    expect(painted).toContain(`<section id="sheet" data-pinned="&amp;pinned=${pinned}" data-on:newt-repaint__window="`)
    expect(painted).toContain('@get(\'/contacts/c-1/sheet?\' + (el.dataset.pinned ?? \'\')')
    expect(painted).toContain('>c-1 Ana</section>')
    const again = await text(`/contacts/c-1/sheet?&pinned=${pinned}`)
    expect(again).toContain(`data-pinned="&amp;pinned=${pinned}"`)
    expect(again).toContain('>c-1 Ana</section>')
    expect(await text('/contacts/c-2/sheet')).toContain('>c-2 none</section>')
    expect(await text(`/contacts/c-1/sheet?input=${encodeURIComponent(JSON.stringify({ name: 'Eva' }))}&pinned=${pinned}`)).toContain('>c-1 Eva</section>')
  })

  test('a region refreshed to append adds what is inside its element to the one in the page', async () => {
    const PAGES = [['Ana', 'Luis'], ['Marta', 'Pau']]
    const RowsRegion = region('rows', {
      signals: z.object({ page: z.number().default(0) }),
      render: ({ page: at }) => new Html(`<tbody>${PAGES[at]!.map(name => `<tr><td>${name}</td></tr>`).join('')}</tbody>`),
    })
    const router = await pagesAt(import.meta.dir, '')
    router.get('/rows', RowsRegion)
    const text = async (path: string) => (await router.answer(new Request(`http://ws.test${path}`)))!.text()

    const next = await text(`/rows?append&datastar=${encodeURIComponent('{"page":1}')}`)
    expect(next).toBe('event: datastar-patch-elements\ndata: selector #rows\ndata: mode append\ndata: elements <tr><td>Marta</td></tr><tr><td>Pau</td></tr>\n\n')
    expect(await text(`/rows?append&input=${encodeURIComponent('{"page":1}')}&datastar=${encodeURIComponent('{"page":0}')}`)).toBe(next)
    expect((await router.answer(new Request('http://ws.test/rows?append&input=nope')))!.status).toBe(400)
    expect(await text(`/rows?append=t1&input=${encodeURIComponent('{"page":1}')}`)).toBe('event: datastar-patch-elements\ndata: selector #rows > [data-more="t1"]\ndata: mode replace\ndata: elements <tr><td>Marta</td></tr><tr><td>Pau</td></tr>\n\n')
    for (const query of ['append=t%22%5D%2Cbody', 'key=x%22%5D%0Adata%3A%20elements%20%3Cb%3E', 'key=']) {
      expect((await router.answer(new Request(`http://ws.test/rows?${query}`)))!.status).toBe(400)
    }
  })

  test('an action is a POST where it is registered: it parses its signals, its page\'s input and its params with its schema, its errors painted by field', async () => {
    const made: unknown[] = []
    class Contact_Module extends Module {
      create = async (input: unknown, actor: unknown) => void made.push([input, actor])
    }
    type Modules = { contacts: Contact_Module }
    const CreateContactAction = action('create-contact', {
      input: z.object({ name: z.string().trim().min(1) }),
      run: (input, { modules, actor }: ActionProps<Modules>) => modules.contacts.create(input, actor),
    })
    const RenameContactAction = action('rename-contact', {
      input: z.object({ contactId: z.string(), name: z.string() }),
      run: (input, { modules, actor }: ActionProps<Modules>) => modules.contacts.create(input, actor),
    })
    const router = await pagesAt(import.meta.dir, '/app', { context: contextOf({ contacts: base => new Contact_Module('contacts', base) }), authenticate: byHeader })
    const app = router.group('', { middleware: signedIn })
    app.post('/contacts', CreateContactAction)
    app.post('/contacts/:contactId/rename', RenameContactAction)
    const send = (body: string, { user = 'ana', site = 'same-origin', query = '?form', path = '/app/contacts' } = {}) => router.answer(new Request(`http://ws.test${path}${query}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': site, ...fromDatastar, ...user ? { 'x-user': user } : {} },
      body,
    }))!

    const done = (await send('{"createContact":{"name":" Acme ","search":"a"}}'))!
    expect([done.status, done.headers.get('content-type')]).toEqual([200, 'text/event-stream'])
    const form = '#form-create-contact'
    const alerts = (events: string) => [...events.matchAll(/data: selector (.+)\ndata: mode inner\ndata: elements (.*)\n/g)].map(([, at, html]) => [at, html])
    expect(alerts(await done.text())).toEqual([[`${form} [data-error-for="name"]`, '<span></span>'], [`${form} [data-error-for="_form"]`, '<span></span>']])
    expect(made).toEqual([[{ name: 'Acme' }, { userId: 'ana' }]])
    const refused = alerts(await (await send('{"createContact":{"name":" "}}'))!.text())
    expect(refused[0]![0]).toBe(`${form} [data-error-for="name"]`)
    expect(refused[0]![1]).toMatch(/^<span>.+<\/span>$/)
    expect((await send('{"name":'))!.status).toBe(400)
    // Only its own signals are read, those under its name; what the page sent as it painted it, over them.
    expect(await (await send('{"name":"Out","createContact":{"name":" "}}'))!.text()).toContain('<span>')
    await send('{"createContact":{"name":"Old"}}', { query: `?form&input=${encodeURIComponent('{"name":"Mía"}')}` })
    expect(made.at(-1)).toEqual([{ name: 'Mía' }, { userId: 'ana' }])
    expect((await send('{}', { query: '?input=not-json' }))!.status).toBe(400)
    // Its path's params, over all the rest: what the URL says, nothing else.
    await send('{"renameContact":{"contactId":"other","name":"Eva"}}', { path: '/app/contacts/c-1/rename' })
    expect(made.at(-1)).toEqual([{ contactId: 'c-1', name: 'Eva' }, { userId: 'ana' }])
    const closing = `?form&done=${encodeURIComponent('{"creating":false,"name":""}')}`
    expect(await (await send('{"createContact":{"name":"Pau"}}', { query: closing }))!.text()).toEndWith('event: datastar-patch-signals\ndata: signals {"creating":false,"name":""}\n\n')
    expect(await (await send('{"createContact":{"name":" "}}', { query: closing }))!.text()).not.toContain('datastar-patch-signals')
    expect((await send('{"createContact":{"name":"Luis"}}', { site: 'cross-site' }))!.status).toBe(403)
    expect(await (await send('{"createContact":{"name":"Luis"}}', { user: '' }))!.text()).toContain('window.location.reload()')
    // Sent by a button and not a form, there are no alerts: refused, an answer of its own; done, no events.
    expect((await send('{"createContact":{"name":" "}}', { query: '' }))!.status).toBe(400)
    expect(await (await send('{"createContact":{"name":"Rut"}}', { query: '' }))!.text()).toBe('')
  })

  test('a page\'s live stream is at its own path, behind its guard, and the page is told where it is', async () => {
    const router = await pagesAt(import.meta.dir, '/app', { authenticate: byHeader })
    const app = router.group('', { middleware: signedIn })
    app.get('', page(({ live }) => new Html(`live at ${live}`)))
    app.get('/contacts/:contactId', page(({ live, params }) => new Html(`${params.contactId} live at ${live}`)))
    const at = (path: string, init: RequestInit = { headers: { 'x-user': 'ana' } }) => router.answer(new Request(`http://ws.test${path}`, init))

    expect(await (await at('/app'))!.text()).toBe('live at /app?newt-live')
    expect(await (await at('/app/contacts/c-1'))!.text()).toBe('c-1 live at /app/contacts/c-1?newt-live')
    const closing = new AbortController()
    const live = (await at('/app/contacts/c-1?newt-live', { headers: { 'x-user': 'ana', ...fromDatastar }, signal: closing.signal }))!
    expect(live.headers.get('content-type')).toBe('text/event-stream')
    const reader = live.body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe(': live\n\n')
    closing.abort()
    expect((await reader.read()).done).toBe(true)
    expect(await (await at('/app/contacts/c-1?newt-live', { headers: fromDatastar }))!.text()).toContain('window.location.reload()')
  })

  test('a region that names events is painted again, in every page open, once its context publishes one; an action answers nothing of its own', async () => {
    class Contact_Module extends Module {
      constructor(name: string, private readonly base: ContextBase) {
        super(name, base)
      }

      create = async (name: string) => this.base.bus.publish({ name: 'contact.created', payload: { name }, occurredAt: new Date().toISOString() })
    }
    const context = contextOf({ contacts: base => new Contact_Module('contacts', base) })
    const RowsRegion = region('contact-rows', { on: ['contact.created'], render: () => new Html('<tbody></tbody>') })
    const CreateContactAction = action('create-contact', {
      input: z.object({ name: z.string() }),
      run: ({ name }, { modules }: ActionProps<{ contacts: Contact_Module }>) => modules.contacts.create(name),
    })
    const PaintsRowsAction = action('paints-rows', { input: z.object({}), run: () => new Html('<tbody></tbody>') })
    const router = await pagesAt(import.meta.dir, '/app', { context })
    const contacts = router.group('/contacts')
    contacts.get('', page(async () => new Html(`${await RowsRegion({})}`)))
    contacts.get('/rows', RowsRegion)
    contacts.post('', CreateContactAction)
    contacts.post('/paint', PaintsRowsAction)
    const post = (path: string, body: string) => router.answer(new Request(`http://ws.test/app/contacts${path}?form`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
      body,
    }))
    const closing = new AbortController()
    const reader = (await router.answer(new Request('http://ws.test/app/contacts?newt-live', { signal: closing.signal })))!.body!.getReader()
    await reader.read()

    expect(await (await post('', '{"createContact":{"name":"Ana"}}'))!.text()).not.toContain('contact-rows')
    expect(new TextDecoder().decode((await reader.read()).value)).toContain(`for (const detail of [{"region":"contact-rows"}]) window.dispatchEvent(new CustomEvent('newt-repaint', { detail }))`)
    closing.abort()
    expect((await post('/paint', '{}'))!.status).toBe(500)
    // Painted again on events, a region needs the context that publishes them.
    const bare = await pagesAt(import.meta.dir, '')
    expect(() => bare.get('/rows', region('bare-rows', { on: ['contact.created'], render: () => new Html('<p></p>') }))).toThrow('its pages were given no context')
  })

  test('styles that name a file that is not there stop it', async () => {
    await expect(pagesAt(import.meta.dir, '', { styles: ['/nowhere/base.css'] })).rejects.toThrow('The pages\' styles name /nowhere/base.css, which is not there')
  })
})

describe('pagesAt, what a value puts in an expression', () => {
  /** Every value a param could be given to end the string of an expression, the expression, or its attribute. */
  const HOSTILE = ['x\')(alert(1))(\'', 'a"b', 'a\\b', '</script><script>alert(1)</script>', 'a\nb', 'a)b']

  /** The strings of the `@get('…')` and `@post('…')` of a page, as the browser reads its attributes: each a URL's plain characters alone. */
  function expressionStrings(html: string): string[] {
    const attributes = [...html.matchAll(/\s(data-[\w:.-]+)="([^"]*)"/g)].map(([, , value]) => value!.replace(/&#39;/g, '\'').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))
    return attributes.flatMap(value => [...value.matchAll(/@(?:get|post)\(('[^']*')/g)].map(([, literal]) => literal!))
  }

  test('a param of the page, of its region or of its action never ends their strings: live, refresh, repaint and post', async () => {
    const touch = action('touch', { input: z.object({ id: z.string() }), run: () => undefined })
    const sheet = region('sheet', {
      on: ['x.*'],
      signals: z.object({}),
      render: (_signals, { params }: RegionProps) => new Html(`<div>${params['id']!.length}</div>`),
    })
    const { refresh } = await import('../region/region')
    const { post } = await import('../action/action')
    const router = await pagesAt(await folderOf({}), '', { context: contextOf() })
    const one = router.group('/things/:id')
    one.get('', page(async ({ live }) => {
      const { Document } = await import('@newt-js/html')
      const painted = await sheet({})
      return Document({ lang: 'en', title: 't', datastar: '/d.js', live, children: new Html(`${painted}<button data-on:click="${post(touch).replaceAll('\'', '&#39;')}"></button><input data-on:input="${refresh(sheet).replaceAll('\'', '&#39;')}">`) })
    }))
    one.get('/sheet', sheet)
    one.post('/touch', touch)

    for (const value of HOSTILE) {
      const html = await (await router.answer(new Request(`http://ws.test/things/${encodeURIComponent(value)}`))!).text()
      const strings = expressionStrings(html)
      expect(strings, value).toHaveLength(4)
      for (const literal of strings) {
        expect(literal, value).toMatch(/^'[A-Za-z0-9\-._/?=&%:,;@+]*'$/)
      }
      expect(strings[0], value).toContain(`/things/${encodeURIComponent(value).replace(/['()!*~]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)}`)
    }
  })

  test('the page as it is asked for, its path raw, is live at its route\'s path, its params escaped', async () => {
    const router = await pagesAt(await folderOf({}), '')
    router.group('/contacts/:id').get('', page(({ live }) => new Html(`<p>${live}</p>`)))

    const html = await (await router.answer(new Request('http://ws.test/contacts/x\')(alert(document.domain))(\''))!).text()

    expect(html).toBe('<p>/contacts/x%27%29%28alert%28document.domain%29%29%28%27?newt-live</p>')
  })
})

describe('pagesAt, its own files', () => {
  test('its stylesheet and Datastar are answered with no one to know: authenticate runs for pages alone', async () => {
    const folder = await folderOf({ 'more.css': 'p { color: red }' })
    let asked = 0
    const router = await pagesAt(folder, '', { styles: [join(folder, 'more.css')], authenticate: async () => (asked++, null) })
    router.get('/', page(({ stylesheet, datastar }) => new Html(`<link href="${stylesheet}"><script src="${datastar}"></script>`)))

    const html = await (await router.answer(new Request('http://ws.test/'))!).text()
    expect(asked).toBe(1)
    for (const [, path] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      expect((await router.answer(new Request(`http://ws.test${path}`))!).status, path).toBe(200)
    }
    expect(asked).toBe(1)
  })
})
