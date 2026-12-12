import { DATASTAR_FILE }    from '@newt-js/html'
import { DATASTAR_VERSION } from '@newt-js/html'
import { afterEach }        from 'bun:test'
import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { mkdtemp }          from 'node:fs/promises'
import { rm }               from 'node:fs/promises'
import { tmpdir }           from 'node:os'
import { join }             from 'node:path'
// --------------------------------------------------------
import { MemoryCluster }    from '../../../../application/cluster/memory-cluster/memory-cluster'
import { BoundedContext }   from '../../../../application/context/bounded-context/bounded-context'
import { ContextBase }      from '../../../../application/context/context-base/context-base'
import { Platform }         from '../../../../application/platform/platform/platform'
import { Module }           from '../../../../domain/module/module/module'
import { MemoryDatabase }   from '../../../database/memory/memory-database/memory-database'
import { answerOf }         from '../../serve/answer-of/answer-of'
import { pagesAt }          from './pages-at'

const folders: string[] = []

afterEach(async () => {
  for (const each of folders.splice(0)) {
    await rm(each, { recursive: true })
  }
})

/** A folder of pages: each file's path, and its code. */
async function pages(files: Record<string, string>): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'newt-pages-'))
  folders.push(folder)
  for (const [file, code] of Object.entries(files)) {
    await Bun.write(join(folder, file), code)
  }
  return folder
}

const painting = (text: string) => `export default () => ${JSON.stringify(text)}\n`

describe('pagesAt', () => {
  test('each page.tsx answers HTML at the path of its folders, a [param] folder one of its segments', async () => {
    const folder = await pages({
      'page.tsx': painting('<h1>home</h1>'),
      'contacts/page.tsx': painting('<h1>contacts</h1>'),
      'contacts/[contactId]/page.tsx': 'export default ({ params }) => `<h1>${params.contactId}</h1>`\n',
      'contacts/contact-row.tsx': painting('not a page'),
      'contacts/contact-row/row.tsx': painting('not a page'),
    })
    const router = await pagesAt(folder, '')
    const at = async (path: string) => answerOf([router], new Request(`http://ws.test${path}`))

    const home = (await at('/'))!
    expect(home.headers.get('content-type')).toBe('text/html; charset=utf-8')
    expect(await home.text()).toBe('<h1>home</h1>')
    expect(await (await at('/contacts'))!.text()).toBe('<h1>contacts</h1>')
    expect(await (await at('/contacts/c-1'))!.text()).toBe('<h1>c-1</h1>')
    expect(await (await at('/contacts/contact-row'))!.text()).toBe('<h1>contact-row</h1>')
    expect(await at('/contacts/contact-row/row')).toBeNull()
  })

  test('under a prefix, its root page answers at the prefix', async () => {
    const router = await pagesAt(await pages({ 'page.tsx': painting('auth'), 'sign-in/page.tsx': painting('sign in') }), '/auth')

    expect(await (await answerOf([router], new Request('http://ws.test/auth')))!.text()).toBe('auth')
    expect(await (await answerOf([router], new Request('http://ws.test/auth/sign-in')))!.text()).toBe('sign in')
  })

  test('a page that answers a Response of its own answers it as it is', async () => {
    const router = await pagesAt(await pages({ 'page.tsx': 'export default () => Response.redirect("http://ws.test/contacts", 302)\n' }), '')

    expect((await answerOf([router], new Request('http://ws.test/')))!.status).toBe(302)
  })

  test('each layout.tsx frames every page in its folder and under it, the outermost first', async () => {
    const framing = (tag: string) => `export default async ({ children }) => \`<${tag}>\${await children}</${tag}>\`\n`
    const router = await pagesAt(await pages({
      'layout.tsx': framing('html'),
      'page.tsx': painting('home'),
      'contacts/layout.tsx': framing('main'),
      'contacts/[contactId]/page.tsx': 'export default ({ params }) => params.contactId\n',
    }), '')
    const at = async (path: string) => (await answerOf([router], new Request(`http://ws.test${path}`)))!.text()

    expect(await at('/')).toBe('<html>home</html>')
    expect(await at('/contacts/c-1')).toBe('<html><main>c-1</main></html>')
  })

  test('each guard.ts guards every page in its folder and under it, before any is painted: a Response it gives is the answer', async () => {
    const folder = await pages({
      'page.tsx': 'export default () => "home"\n',
      'contacts/guard.ts': 'export default ({ actor, request }) => actor ? undefined : Response.redirect(`http://ws.test/sign-in?return_to=${new URL(request.url).pathname}`, 302)\n',
      'contacts/page.tsx': 'import { currentActor } from "' + join(import.meta.dir, '../../../../domain/actor/current-actor/current-actor') + '"\nexport default ({ actor }) => `${actor.userId} as ${currentActor().userId}`\n',
    })
    const router = await pagesAt(folder, '', { authenticate: async request => request.headers.get('x-user') ? { userId: request.headers.get('x-user')! } : null })
    const at = (path: string, user?: string) => answerOf([router], new Request(`http://ws.test${path}`, { headers: user ? { 'x-user': user } : {} }))!

    const away = await at('/contacts')
    expect([away.status, away.headers.get('location')]).toEqual([302, 'http://ws.test/sign-in?return_to=/contacts'])
    expect(await (await at('/contacts', 'ana')).text()).toBe('ana as ana')
    expect(await (await at('/')).text()).toBe('home')
  })

  test('every page, layout and guard is given the modules of its context, published or not', async () => {
    class Contact_Module extends Module {
      list = async () => 'Ana, Luis'
    }
    class Ws_Context extends BoundedContext {
      constructor(base: ContextBase) {
        super('ws', base, { contact: new Contact_Module('contact', base.useCaseRunner) })
      }
    }
    const platform = new Platform({ cluster: new MemoryCluster() })
    const context = new Ws_Context(new ContextBase({ name: 'ws', platform, database: new MemoryDatabase() }))
    const router = await pagesAt(await pages({
      'guard.ts': 'export default ({ modules }) => modules.contact ? undefined : new Response("no modules", { status: 500 })\n',
      'layout.tsx': 'export default async ({ children, modules }) => `<main data-modules="${Object.keys(modules)}">${await children}</main>`\n',
      'page.tsx': 'export default async ({ modules }) => modules.contact.list()\n',
    }), '', { context })

    expect(await (await answerOf([router], new Request('http://ws.test/')))!.text()).toBe('<main data-modules="contact">Ana, Luis</main>')
  })

  test('its styles are one stylesheet, at a path that changes with what they say, which every layout is told', async () => {
    const folder = await pages({
      'layout.tsx': 'export default async ({ children, stylesheet }) => `<link href="${stylesheet}">${await children}`\n',
      'page.tsx': painting('home'),
      'base.css': '.btn { color: red }',
      'mine.css': '.mine { color: blue }',
    })
    const router = await pagesAt(folder, '/auth', { styles: [join(folder, 'base.css'), join(folder, 'mine.css')] })
    const at = (path: string) => answerOf([router], new Request(`http://ws.test${path}`))!
    const href = () => at('/auth').then(async page => /href="([^"]+)"/.exec(await page.text())![1]!)

    const first = await href()
    expect(first).toMatch(/^\/auth\/_newt\/styles\/\w+\.css$/)
    const css = await at(first)
    expect([css.headers.get('content-type'), css.headers.get('cache-control')]).toEqual(['text/css; charset=utf-8', 'public, max-age=31536000, immutable'])
    expect(await css.text()).toBe('.btn { color: red }\n.mine { color: blue }')
    await Bun.sleep(5)
    await Bun.write(join(folder, 'mine.css'), '.mine { color: green }')
    expect(await href()).not.toBe(first)
    expect(await (await at(await href())).text()).toContain('green')
    // Gzipped to whoever takes it so, and gzipped again as it changes.
    const gzipped = (await answerOf([router], new Request(`http://ws.test${await href()}`, { headers: { 'accept-encoding': 'gzip, br' } })))!
    expect([gzipped.headers.get('content-encoding'), gzipped.headers.get('vary')]).toEqual(['gzip', 'accept-encoding'])
    expect(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(await gzipped.arrayBuffer())))).toBe('.btn { color: red }\n.mine { color: green }')
    const refused = (await answerOf([router], new Request(`http://ws.test${await href()}`, { headers: { 'accept-encoding': 'gzip;q=0, br' } })))!
    expect(refused.headers.get('content-encoding')).toBeNull()
    // At the path of what it said before, it is what it says now, not kept.
    expect((await at(first)).headers.get('cache-control')).toBe('no-cache')
  })

  test('the kit\'s styles come first, then those of each component of components/ui/, then the rest; no other CSS of the pages', async () => {
    const folder = await pages({
      'layout.tsx': 'export default async ({ children, stylesheet }) => `<link href="${stylesheet}">${await children}`\n',
      'page.tsx': painting('home'),
      'kit.css': '.kit {}',
      'components/ui/kind-card/kind-card.css': '.kind-card {}',
      'components/ui/avatar/avatar.css': '.avatar {}',
      'contacts/stray.css': '.stray {}',
      'more.css': '.more {}',
    })
    const router = await pagesAt(folder, '', { ui: { name: 'kit', styles: [join(folder, 'kit.css')] }, styles: [join(folder, 'more.css')] })
    const href = /href="([^"]+)"/.exec(await (await answerOf([router], new Request('http://ws.test/')))!.text())![1]!

    expect(await (await answerOf([router], new Request(`http://ws.test${href}`)))!.text()).toBe('.kit {}\n.avatar {}\n.kind-card {}\n.more {}')
  })

  test('Datastar is served at a path with its version, as it was released, and every layout is told where', async () => {
    const router = await pagesAt(await pages({
      'layout.tsx': 'export default async ({ children, datastar }) => `<script src="${datastar}"></script>${await children}`\n',
      'page.tsx': painting('home'),
    }), '/auth')
    const at = (path: string) => answerOf([router], new Request(`http://ws.test${path}`))!

    const src = /src="([^"]+)"/.exec(await (await at('/auth'))!.text())![1]!
    expect(src).toBe(`/auth/_newt/datastar@${DATASTAR_VERSION}.js`)
    const bundle = (await at(src))!
    expect([bundle.headers.get('content-type'), bundle.headers.get('cache-control')]).toEqual(['text/javascript; charset=utf-8', 'public, max-age=31536000, immutable'])
    expect(await bundle.text()).toBe(await Bun.file(DATASTAR_FILE).text())
  })

  test('a region is painted in its page with its id, and again on its own as an event, guarded as a page of its folder', async () => {
    const regionFile = (name: string) => [
      `import { region } from ${JSON.stringify(join(import.meta.dir, '../region/region'))}`,
      `import { Html } from ${JSON.stringify(Bun.resolveSync('@newt-js/html', import.meta.dir))}`,
      `import { z } from ${JSON.stringify(Bun.resolveSync('zod', import.meta.dir))}`,
      `export const Rows = region('${name}', {`,
      '  signals: z.object({ search: z.string().default("") }),',
      '  render: async ({ search }, { modules, actor }) => new Html(`<tbody>${await modules.contacts.list(search)} for ${actor?.userId}</tbody>`),',
      '})',
    ].join('\n')
    const folder = await pages({
      'guard.ts': 'export default ({ actor }) => actor ? undefined : new Response("sign in", { status: 302 })\n',
      'contacts/rows.region.ts': regionFile('contact-rows'),
      'contacts/page.tsx': 'import { Rows } from "./rows.region"\nexport default async () => `<table>${await Rows({})}</table>`\n',
    })
    class Contact_Module extends Module {
      list = async (search: string) => ['Ana', 'Luis'].filter(name => name.toLowerCase().includes(search)).join(', ')
    }
    class Ws_Context extends BoundedContext {
      constructor(base: ContextBase) {
        super('ws', base, { contacts: new Contact_Module('contacts', base.useCaseRunner) })
      }
    }
    const context = new Ws_Context(new ContextBase({ name: 'ws', platform: new Platform({ cluster: new MemoryCluster() }), database: new MemoryDatabase() }))
    const router = await pagesAt(folder, '', { context, authenticate: async request => request.headers.get('x-user') ? { userId: request.headers.get('x-user')! } : null })
    const at = (path: string, user?: string) => answerOf([router], new Request(`http://ws.test${path}`, { headers: user ? { 'x-user': user } : {} }))!
    const again = (signals: string, user = 'ana') => at(`/_newt/regions/contact-rows?datastar=${encodeURIComponent(signals)}`, user)

    expect(await (await at('/contacts', 'ana'))!.text()).toBe('<table><tbody id="contact-rows">Ana, Luis for ana</tbody></table>')
    const painted = (await again('{"search":"lu","other":true}'))!
    expect(painted.headers.get('content-type')).toBe('text/event-stream')
    expect(await painted.text()).toBe('event: datastar-patch-elements\ndata: elements <tbody id="contact-rows">Luis for ana</tbody>\n\n')
    // Its guard sends whoever is not signed in to sign in: from a region, the browser loads its page again instead.
    const away = (await at('/_newt/regions/contact-rows'))!
    expect([away.status, away.headers.get('content-type')]).toEqual([200, 'text/event-stream'])
    expect(await away.text()).toContain('window.location.reload()')
    expect((await again('{"search":'))!.status).toBe(400)
    expect((await again('{"search":3}'))!.status).toBe(400)
    await expect(pagesAt(await pages({ 'a.region.ts': regionFile('rows'), 'b/c.region.ts': regionFile('rows') }), '')).rejects.toThrow('a.region.ts and b/c.region.ts both give a region named rows')
  })

  test('a region that keeps its signals in the URL is painted from its query, and its page tells the browser to start with them and say them there', async () => {
    const folder = await pages({
      'rows.region.ts': [
        `import { region } from ${JSON.stringify(join(import.meta.dir, '../region/region'))}`,
        `import { Html } from ${JSON.stringify(Bun.resolveSync('@newt-js/html', import.meta.dir))}`,
        `import { z } from ${JSON.stringify(Bun.resolveSync('zod', import.meta.dir))}`,
        'export const Rows = region("rows", {',
        '  url: true,',
        '  signals: z.object({ search: z.string().max(10).default(""), kind: z.enum(["", "person"]).catch("") }),',
        '  render: ({ search, kind }) => new Html(`<tbody>${search.length} ${kind}</tbody>`),',
        '})',
      ].join('\n'),
      'page.tsx': 'import { Rows } from "./rows.region"\nexport default async () => `<html><body><table>${await Rows({})}</table></body></html>`\n',
      'plain/page.tsx': 'export default () => "<html><body>plain</body></html>"\n',
    })
    const router = await pagesAt(folder, '')
    const text = async (path: string) => (await answerOf([router], new Request(`http://ws.test${path}`)))!.text()

    const page = await text(`/?search=${encodeURIComponent('a"<b')}&kind=robot&other=1`)
    expect(page).toContain('<tbody id="rows">4 </tbody>')
    const [, signals] = /<body data-signals="([^"]*)"/.exec(page)!
    expect(JSON.parse(signals!.replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&amp;', '&'))).toEqual({ search: 'a"<b', kind: '' })
    const [, effect] = /data-effect="([^"]*)"/.exec(page)!
    expect(effect).toContain('String($search ?? \'\') === &quot;&quot; ? query.delete(&quot;search&quot;) : query.set(&quot;search&quot;, $search)')
    expect(effect).toContain('history.replaceState(')
    expect(await text('/?kind=person')).toContain('<tbody id="rows">0 person</tbody>')
    // One that does not parse, as a link edited by hand, is left out: the page paints as it would without it.
    expect(await text(`/?search=${'x'.repeat(11)}&kind=person`)).toContain('<tbody id="rows">0 person</tbody>')
    expect(await text('/plain')).toBe('<html><body>plain</body></html>')
  })

  test('a region asked for one item paints it alone: instead of the one the page has, at the top, or taken away', async () => {
    const folder = await pages({
      'rows.region.ts': [
        `import { region, item } from ${JSON.stringify(join(import.meta.dir, '../region/region'))}`,
        `import { Html } from ${JSON.stringify(Bun.resolveSync('@newt-js/html', import.meta.dir))}`,
        `import { z } from ${JSON.stringify(Bun.resolveSync('zod', import.meta.dir))}`,
        'const NAMES = { a1: "Ana", l2: "Luis" }',
        'export const Rows = region("rows", {',
        '  signals: z.object({ search: z.string().default("") }),',
        '  render: ({ search }, { key }) => new Html(`<ul>${Object.entries(NAMES)',
        '    .filter(([id, name]) => (key === undefined || id === key) && name.includes(search))',
        '    .map(([id, name]) => `<li data-item="${item(id)["data-item"]}">${name}</li>`).join("")}</ul>`),',
        '})',
      ].join('\n'),
      'page.tsx': 'import { Rows } from "./rows.region"\nexport default async () => `${await Rows({})}`\n',
    })
    const router = await pagesAt(folder, '')
    const text = async (query: string) => (await answerOf([router], new Request(`http://ws.test/_newt/regions/rows?${query}`)))!.text()
    const signals = (search: string) => `datastar=${encodeURIComponent(JSON.stringify({ search }))}`

    expect(await text(`key=a1&present&${signals('')}`)).toBe('event: datastar-patch-elements\ndata: selector #rows > [data-item="a1"]\ndata: elements <li data-item="a1">Ana</li>\n\n')
    expect(await text(`key=l2&${signals('')}`)).toBe('event: datastar-patch-elements\ndata: selector #rows\ndata: mode prepend\ndata: elements <li data-item="l2">Luis</li>\n\n')
    expect(await text(`key=a1&present&${signals('Lu')}`)).toBe('event: datastar-patch-elements\ndata: selector #rows > [data-item="a1"]\ndata: mode remove\ndata: elements \n\n')
    expect(await text(`key=a1&${signals('Lu')}`)).toBe('')
    expect(await text(signals(''))).toContain('<li data-item="a1">Ana</li><li data-item="l2">Luis</li>')
  })

  test('what a page gives a region stays: painted again on its own, it asks for itself with it, and keeps it', async () => {
    const folder = await pages({
      'contacts/[contactId]/sheet.region.ts': [
        `import { region } from ${JSON.stringify(join(import.meta.dir, '../region/region'))}`,
        `import { Html } from ${JSON.stringify(Bun.resolveSync('@newt-js/html', import.meta.dir))}`,
        `import { z } from ${JSON.stringify(Bun.resolveSync('zod', import.meta.dir))}`,
        'export const Sheet = region("sheet", {',
        '  on: ["contact.updated"],',
        '  signals: z.object({ contactId: z.string().default("none") }),',
        '  render: ({ contactId }) => new Html(`<section>${contactId}</section>`),',
        '})',
      ].join('\n'),
      'contacts/[contactId]/page.tsx': 'import { Sheet } from "./sheet.region"\nexport default async ({ params }) => `${await Sheet({ contactId: params.contactId })}`\n',
    })
    class Ws_Context extends BoundedContext {
      constructor(base: ContextBase) {
        super('ws', base, {})
      }
    }
    const context = new Ws_Context(new ContextBase({ name: 'ws', platform: new Platform({ cluster: new MemoryCluster() }), database: new MemoryDatabase() }))
    const router = await pagesAt(folder, '', { context })
    const text = async (path: string) => (await answerOf([router], new Request(`http://ws.test${path}`)))!.text()
    const pinned = encodeURIComponent(JSON.stringify({ contactId: 'c-1' }))

    const page = await text('/contacts/c-1')
    expect(page).toContain(`<section id="sheet" data-pinned="&amp;pinned=${pinned}" data-on:newt-repaint__window="`)
    expect(page).toContain(`@get('/_newt/regions/sheet?' + (el.dataset.pinned ?? '')`)
    expect(page).toContain('>c-1</section>')
    // Painted again whole, it keeps them; asked for an item, or with no pins, it has them not.
    const again = await text(`/_newt/regions/sheet?&pinned=${pinned}`)
    expect(again).toContain(`data-pinned="&amp;pinned=${pinned}"`)
    expect(again).toContain('>c-1</section>')
    expect(await text('/_newt/regions/sheet')).toContain('>none</section>')
    // What a refresh sends for that request alone goes over them.
    expect(await text(`/_newt/regions/sheet?input=${encodeURIComponent(JSON.stringify({ contactId: 'c-2' }))}&pinned=${pinned}`)).toContain('>c-2</section>')
  })

  test('a region refreshed to append adds what is inside its element to the one in the page: two pages leave the rows of both', async () => {
    const folder = await pages({
      'rows.region.ts': [
        `import { region } from ${JSON.stringify(join(import.meta.dir, '../region/region'))}`,
        `import { Html } from ${JSON.stringify(Bun.resolveSync('@newt-js/html', import.meta.dir))}`,
        `import { z } from ${JSON.stringify(Bun.resolveSync('zod', import.meta.dir))}`,
        'const PAGES = [["Ana", "Luis"], ["Marta", "Pau"]]',
        'export const Rows = region("rows", {',
        '  signals: z.object({ page: z.number().default(0) }),',
        '  render: ({ page }) => new Html(`<tbody>${PAGES[page].map(name => `<tr><td>${name}</td></tr>`).join("")}</tbody>`),',
        '})',
      ].join('\n'),
      'page.tsx': 'import { Rows } from "./rows.region"\nexport default async () => `<table>${await Rows({})}</table>`\n',
    })
    const router = await pagesAt(folder, '')
    const text = async (path: string) => (await answerOf([router], new Request(`http://ws.test${path}`)))!.text()
    // What Datastar does with mode append: what it is sent, at the end of the element the selector names.
    const appended = (page: string, event: string) => {
      const [, id] = /data: selector #(\S+)/.exec(event)!
      const added = [...event.matchAll(/^data: elements (.*)$/gm)].map(line => line[1]).join('\n')
      const start = page.indexOf(`id="${id}"`)
      const tag = /<(\w+)[^<]*$/.exec(page.slice(0, start))![1]!
      const end = page.indexOf(`</${tag}>`, start)
      return `${page.slice(0, end)}${added}${page.slice(end)}`
    }

    const next = await text(`/_newt/regions/rows?append&datastar=${encodeURIComponent('{"page":1}')}`)
    expect(next).toBe('event: datastar-patch-elements\ndata: selector #rows\ndata: mode append\ndata: elements <tr><td>Marta</td></tr><tr><td>Pau</td></tr>\n\n')
    // What the page knew as it painted its last row, sent for that request alone, over the page's signals.
    expect(await text(`/_newt/regions/rows?append&input=${encodeURIComponent('{"page":1}')}&datastar=${encodeURIComponent('{"page":0}')}`)).toBe(next)
    expect((await answerOf([router], new Request('http://ws.test/_newt/regions/rows?append&input=nope')))!.status).toBe(400)
    expect(appended(await text('/'), next)).toBe('<table><tbody id="rows"><tr><td>Ana</td></tr><tr><td>Luis</td></tr><tr><td>Marta</td></tr><tr><td>Pau</td></tr></tbody></table>')
    // With the token of the row that asked for it, in its place: gone, as the tabs changed meanwhile, nothing is painted.
    expect(await text(`/_newt/regions/rows?append=t1&input=${encodeURIComponent('{"page":1}')}`)).toBe('event: datastar-patch-elements\ndata: selector #rows > [data-more="t1"]\ndata: mode replace\ndata: elements <tr><td>Marta</td></tr><tr><td>Pau</td></tr>\n\n')
    // A token, or a key, that a selector could not name as it is: a 400, never a line of the stream.
    for (const query of ['append=t%22%5D%2Cbody', 'key=x%22%5D%0Adata%3A%20elements%20%3Cb%3E', 'key=']) {
      expect((await answerOf([router], new Request(`http://ws.test/_newt/regions/rows?${query}`)))!.status).toBe(400)
    }
  })

  test('an action is a POST at the path of its file: it parses the signals with its schema and runs, its errors painted by field, guarded as a page of its folder', async () => {
    const folder = await pages({
      'guard.ts': 'export default ({ actor }) => actor ? undefined : new Response("sign in", { status: 302 })\n',
      'contacts/create-contact.action.ts': [
        `import { action } from ${JSON.stringify(join(import.meta.dir, '../action/action'))}`,
        `import { z } from ${JSON.stringify(Bun.resolveSync('zod', import.meta.dir))}`,
        'export const createContact = action(z.object({ name: z.string().trim().min(1) }), (input, { modules, actor }) => modules.contacts.create(input, actor))',
        'export const notAnAction = 1',
      ].join('\n'),
    })
    const made: unknown[] = []
    class Contact_Module extends Module {
      create = async (input: unknown, actor: unknown) => void made.push([input, actor])
    }
    class Ws_Context extends BoundedContext {
      constructor(base: ContextBase) {
        super('ws', base, { contacts: new Contact_Module('contacts', base.useCaseRunner) })
      }
    }
    const context = new Ws_Context(new ContextBase({ name: 'ws', platform: new Platform({ cluster: new MemoryCluster() }), database: new MemoryDatabase() }))
    const router = await pagesAt(folder, '/app', { context, authenticate: async request => request.headers.get('x-user') ? { userId: request.headers.get('x-user')! } : null })
    const send = (body: string, { user = 'ana', site = 'same-origin', query = '?form' } = {}) => answerOf([router], new Request(`http://ws.test/app/_newt/actions/contacts/create-contact/createContact${query}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': site, ...user ? { 'x-user': user } : {} },
      body,
    }))!

    const done = (await send('{"createContact":{"name":" Acme ","search":"a"}}'))!
    expect([done.status, done.headers.get('content-type')]).toEqual([200, 'text/event-stream'])
    // Done: the alerts of its form emptied, that of its field and that of the whole form.
    const form = '#form-contacts-create-contact-createContact'
    const alerts = (events: string) => [...events.matchAll(/data: selector (.+)\ndata: mode inner\ndata: elements (.*)\n/g)].map(([, at, html]) => [at, html])
    expect(alerts(await done.text())).toEqual([[`${form} [data-error-for="name"]`, '<span></span>'], [`${form} [data-error-for="_form"]`, '<span></span>']])
    expect(made).toEqual([[{ name: 'Acme' }, { userId: 'ana' }]])
    const refused = alerts(await (await send('{"createContact":{"name":" "}}'))!.text())
    expect(refused[0]![0]).toBe(`${form} [data-error-for="name"]`)
    expect(refused[0]![1]).toMatch(/^<span>.+<\/span>$/)
    expect(refused[1]).toEqual([`${form} [data-error-for="_form"]`, '<span></span>'])
    expect((await send('{"name":'))!.status).toBe(400)
    // Only its own signals are read, those under its name; what the page sent as it painted it, over them.
    expect(await (await send('{"name":"Out","createContact":{"name":" "}}'))!.text()).toContain('<span>')
    await send('{"createContact":{"name":"Old"}}', { query: `?form&input=${encodeURIComponent('{"name":"Mía"}')}` })
    expect(made.at(-1)).toEqual([{ name: 'Mía' }, { userId: 'ana' }])
    expect((await send('{}', { query: '?input=not-json' }))!.status).toBe(400)
    expect((await send('{}', { query: `?input=${encodeURIComponent('[1]')}` }))!.status).toBe(400)
    // Done, the page takes the signals its form asked for; refused, it takes none.
    const closing = `?form&done=${encodeURIComponent('{"creating":false,"name":""}')}`
    expect(await (await send('{"createContact":{"name":"Pau"}}', { query: closing }))!.text()).toEndWith('event: datastar-patch-signals\ndata: signals {"creating":false,"name":""}\n\n')
    expect(await (await send('{"createContact":{"name":" "}}', { query: closing }))!.text()).not.toContain('datastar-patch-signals')
    expect(await (await send('{"createContact":{"name":"Eva"}}', { query: '?form&done=not-json' }))!.text()).not.toContain('datastar-patch-signals')
    expect((await send('{"createContact":{"name":"Luis"}}', { site: 'cross-site' }))!.status).toBe(403)
    expect(await (await send('{"createContact":{"name":"Luis"}}', { user: '' }))!.text()).toContain('window.location.reload()')
    // Sent by a button and not a form, there are no alerts: refused, an answer of its own; done, no events.
    expect((await send('{"createContact":{"name":" "}}', { query: '' }))!.status).toBe(400)
    expect(await (await send('{"createContact":{"name":"Rut"}}', { query: '' }))!.text()).toBe('')
    expect(made).toHaveLength(5)
    expect((await answerOf([router], new Request('http://ws.test/app/_newt/actions/contacts/create-contact/notAnAction', { method: 'POST' })))!.status).toBe(404)
  })

  test('each page has its live stream at its own path, guarded as it, and is told where it is', async () => {
    const folder = await pages({
      'guard.ts': 'export default ({ actor }) => actor ? undefined : new Response("sign in", { status: 302 })\n',
      'page.tsx': 'export default ({ live }) => `live at ${live}`\n',
      'contacts/[contactId]/page.tsx': 'export default ({ live, params }) => `${params.contactId} live at ${live}`\n',
    })
    const router = await pagesAt(folder, '/app', { authenticate: async request => request.headers.get('x-user') ? { userId: request.headers.get('x-user')! } : null })
    const at = (path: string, init: RequestInit = { headers: { 'x-user': 'ana' } }) => answerOf([router], new Request(`http://ws.test${path}`, init))

    expect(await (await at('/app'))!.text()).toBe('live at /app/_newt/live')
    expect(await (await at('/app/contacts/c-1'))!.text()).toBe('c-1 live at /app/_newt/live/contacts/c-1')
    const closing = new AbortController()
    const live = (await at('/app/_newt/live/contacts/c-1', { headers: { 'x-user': 'ana' }, signal: closing.signal }))!
    expect(live.headers.get('content-type')).toBe('text/event-stream')
    const reader = live.body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe(': live\n\n')
    closing.abort()
    expect((await reader.read()).done).toBe(true)
    // Not signed in, its guard stops it: the browser loads the page again, whose own guard sends it on.
    expect(await (await at('/app/_newt/live/contacts/c-1', {}))!.text()).toContain('window.location.reload()')
  })

  test('a region that names events is painted again, in every page open, once its context publishes one', async () => {
    const folder = await pages({
      'contacts/rows.region.ts': [
        `import { region } from ${JSON.stringify(join(import.meta.dir, '../region/region'))}`,
        `import { Html } from ${JSON.stringify(Bun.resolveSync('@newt-js/html', import.meta.dir))}`,
        'export const Rows = region("contact-rows", { on: ["contact.created"], render: () => new Html("<tbody></tbody>") })',
        'export const Quiet = region("quiet", { render: () => new Html("<p></p>") })',
      ].join('\n'),
      'contacts/page.tsx': 'import { Rows, Quiet } from "./rows.region"\nexport default async () => `${await Rows({})}${await Quiet({})}`\n',
    })
    class Ws_Context extends BoundedContext {
      constructor(base: ContextBase) {
        super('ws', base, {})
      }
    }
    const context = new Ws_Context(new ContextBase({ name: 'ws', platform: new Platform({ cluster: new MemoryCluster() }), database: new MemoryDatabase() }))
    const router = await pagesAt(folder, '/app', { context })
    const at = (path: string, signal?: AbortSignal) => answerOf([router], new Request(`http://ws.test${path}`, signal ? { signal } : {}))

    expect(await (await at('/app/contacts'))!.text()).toBe(`<tbody id="contact-rows" data-on:newt-repaint__window="evt.detail.region === 'contact-rows' &amp;&amp; @get('/app/_newt/regions/contact-rows?' + (el.dataset.pinned ?? '') + (evt.detail.key &amp;&amp; el.querySelector('[data-item]:not([data-item=&quot;' + evt.detail.key + '&quot;])') ? '&amp;key=' + evt.detail.key + (el.querySelector('[data-item=&quot;' + evt.detail.key + '&quot;]') ? '&amp;present' : '') : ''))"></tbody><p id="quiet"></p>`)
    const closing = new AbortController()
    const reader = (await at('/app/_newt/live/contacts', closing.signal))!.body!.getReader()
    await reader.read()
    await context.base.bus.publish({ name: 'contact.created', payload: {}, occurredAt: new Date().toISOString() })
    expect(new TextDecoder().decode((await reader.read()).value)).toContain(`for (const detail of [{"region":"contact-rows"}]) window.dispatchEvent(new CustomEvent('newt-repaint', { detail }))`)
    closing.abort()
    // Painted again on events, a region needs the context that publishes them.
    await expect(pagesAt(folder, '/app')).rejects.toThrow('The region contact-rows is painted again on contact.created, but its pages were given no context')
  })

  test('an action answers nothing of its own: the events of its use case paint its regions again, in the page that sent it too', async () => {
    const folder = await pages({
      'contacts/rows.region.ts': [
        `import { region } from ${JSON.stringify(join(import.meta.dir, '../region/region'))}`,
        `import { Html } from ${JSON.stringify(Bun.resolveSync('@newt-js/html', import.meta.dir))}`,
        'export const Rows = region("contact-rows", { on: ["contact.*"], render: () => new Html("<tbody></tbody>") })',
      ].join('\n'),
      'contacts/page.tsx': 'import { Rows } from "./rows.region"\nexport default async () => `${await Rows({})}`\n',
      'contacts/contact.action.ts': [
        `import { action } from ${JSON.stringify(join(import.meta.dir, '../action/action'))}`,
        `import { Html } from ${JSON.stringify(Bun.resolveSync('@newt-js/html', import.meta.dir))}`,
        `import { z } from ${JSON.stringify(Bun.resolveSync('zod', import.meta.dir))}`,
        'export const createContact = action(z.object({ name: z.string() }), ({ name }, { modules }) => modules.contacts.create(name))',
        'export const paintsRows = action(z.object({}), () => new Html("<tbody></tbody>"))',
      ].join('\n'),
    })
    class Contact_Module extends Module {
      constructor(name: string, private readonly base: ContextBase) {
        super(name, base.useCaseRunner)
      }

      create = async (name: string) => this.base.bus.publish({ name: 'contact.created', payload: { name }, occurredAt: new Date().toISOString() })
    }
    class Ws_Context extends BoundedContext {
      constructor(base: ContextBase) {
        super('ws', base, { contacts: new Contact_Module('contacts', base) })
      }
    }
    const context = new Ws_Context(new ContextBase({ name: 'ws', platform: new Platform({ cluster: new MemoryCluster() }), database: new MemoryDatabase() }))
    const router = await pagesAt(folder, '', { context })
    const post = (name: string, body: string) => answerOf([router], new Request(`http://ws.test/_newt/actions/contacts/contact/${name}?form`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
      body,
    }))
    const closing = new AbortController()
    const reader = (await answerOf([router], new Request('http://ws.test/_newt/live/contacts', { signal: closing.signal })))!.body!.getReader()
    await reader.read()

    const answered = await (await post('createContact', '{"createContact":{"name":"Ana"}}'))!.text()
    expect(answered).not.toContain('contact-rows')
    expect(new TextDecoder().decode((await reader.read()).value)).toContain(`for (const detail of [{"region":"contact-rows"}]) window.dispatchEvent(new CustomEvent('newt-repaint', { detail }))`)
    closing.abort()
    // Painting a region of its own, it is told what to do instead.
    expect((await post('paintsRows', '{}'))!.status).toBe(500)
  })

  test('styles that name a file that is not there stop it', async () => {
    await expect(pagesAt(await pages({ 'page.tsx': painting('a') }), '', { styles: ['/nowhere/base.css'] })).rejects.toThrow('The pages\' styles name /nowhere/base.css, which is not there')
  })

  test('two pages at one path, or a page.tsx that gives no page, stop it', async () => {
    await expect(pagesAt(await pages({ '[a]/page.tsx': painting('a'), '[b]/page.tsx': painting('b') }), '')).rejects.toThrow('[a]/page.tsx and [b]/page.tsx are both the page at /:b')
    await expect(pagesAt(await pages({ 'page.tsx': 'export const x = 1\n' }), '')).rejects.toThrow('page.tsx gives no page: export default page(…)')
    await expect(pagesAt(await pages({ 'page.tsx': painting('a'), 'guard.ts': 'export const x = 1\n' }), '')).rejects.toThrow('guard.ts gives no guard: export default guard(…)')
  })
})
