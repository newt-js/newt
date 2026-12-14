import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
// --------------------------------------------------------
import { linkStep }       from '../../commands/add-page/add-page'
import { contextScreens } from '../../project/project'
import { emptyFolder }    from '../../testing/testing'
import { virtualFiles }   from '../virtual-files/virtual-files'
import { wirePages }      from './wire-pages'

/** A context's file as one writes it by hand: ctx, not context, and no MIGRATIONS_FOLDER. */
const BY_HAND = `import { BoundedContext } from '@newt-js/core/application'
import { ContextBase } from '@newt-js/core/application'

/** Notes: what people write down. */
export class Notes_Context extends BoundedContext {

  static helper(context: Notes_Context): Notes_Context {
    return context
  }

  static async open(platform: Platform, place: DataPlace): Promise<Notes_Context> {
    const base = await ContextBase.open({ name: 'notes', platform, place, site })
    const ctx = new Notes_Context(base)
    return ctx
  }

}
`

async function wired(code: string): Promise<{ outcome: Awaited<ReturnType<typeof wirePages>>, text: string | null }> {
  const files = virtualFiles(emptyFolder())
  await files.write('c.ts', code)
  const outcome = await wirePages({ action: 'wire-pages', path: 'c.ts', register: 'registerNotesPages', from: './pages/notes.pages' }, files)
  return { outcome, text: await files.read('c.ts') }
}

describe('wirePages', () => {
  test('wires its pages, registered, before the return that ends its static open, by what it keeps the context in; PAGES_FOLDER above the class\'s comment', async () => {
    const { outcome, text } = await wired(BY_HAND)
    expect(outcome.status).toBe('updated')
    expect(text).toContain("import { basecoat } from '@newt-js/ui-basecoat'")
    expect(text).toContain("import { join } from 'node:path'")
    expect(text).toContain("import { pagesAt } from '@newt-js/core/http'")
    expect(text).toContain("import { registerNotesPages } from './pages/notes.pages'")
    expect(text).toContain("const PAGES_FOLDER = join(import.meta.dir, 'pages')\n\n/** Notes: what people write down. */\nexport class Notes_Context")
    expect(text).toContain('  static helper(context: Notes_Context): Notes_Context {\n    return context\n  }')
    expect(text).toContain('    const pages = await pagesAt(PAGES_FOLDER, ctx.base.site.app, { ui: basecoat, context: ctx })\n    registerNotesPages(pages)\n    ctx.base.pages = pages\n    return ctx\n')
    // Run again: wired, it changes nothing.
    expect((await wired(text!)).outcome.status).toBe('skipped')
  })

  test('reuses a PAGES_FOLDER that says the same; refuses one of its own', async () => {
    const same = BY_HAND.replace('/** Notes', 'const PAGES_FOLDER = join(import.meta.dir, "pages")\n\n/** Notes')
    expect((await wired(same)).text!.match(/const PAGES_FOLDER/g)).toHaveLength(1)
    const other = await wired(BY_HAND.replace('/** Notes', 'const PAGES_FOLDER = 3\n\n/** Notes'))
    expect(other.outcome.failed).toBe(true)
    expect(other.outcome.warnings[0]).toBe("c.ts has a PAGES_FOLDER of its own, so newt did not wire its pages: rename it, then run newt add page again; newt's is const PAGES_FOLDER = join(import.meta.dir, 'pages')")
  })

  test('where its open does not end returning its context, it says all there is to write', async () => {
    const { outcome } = await wired(BY_HAND.replace('    return ctx\n', '    return Promise.resolve(ctx)\n'))
    expect(outcome.failed).toBe(true)
    expect(outcome.warnings[0]).toBe("c.ts has no static open that ends returning its context, so newt did not wire its pages: add import { pagesAt } from '@newt-js/core/http'; import { basecoat } from '@newt-js/ui-basecoat'; import { join } from 'node:path'; import { registerNotesPages } from './pages/notes.pages'; const PAGES_FOLDER = join(import.meta.dir, 'pages'); and in its open, before it returns the context, const pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context }); registerNotesPages(pages); context.base.pages = pages")
  })

  test('pages it gives already: registered, it changes nothing; unregistered, it says what to write', async () => {
    const given = BY_HAND.replace('    return ctx\n', '    ctx.base.pages = await pagesAt(P, \'\', { context: ctx })\n    return ctx\n')
    const unregistered = await wired(given)
    expect(unregistered.outcome.failed).toBe(true)
    expect(unregistered.outcome.warnings[0]).toBe("c.ts gives its base pages that registerNotesPages does not register: import { registerNotesPages } from './pages/notes.pages', and call registerNotesPages(<the router pagesAt gave>) before its base is given it")
    expect((await wired(given.replace('    ctx.base.pages', '    registerNotesPages(router)\n    ctx.base.pages'))).outcome.status).toBe('skipped')
  })
})

describe('contextScreens', () => {
  const atAppPath = (code: string) => contextScreens(code).atAppPath
  const pages = (code: string) => contextScreens(code).pages

  test('an app or files at its site\'s app path given to ContextBase.open, in the call or by their scope, or an app to super.open', () => {
    expect(atAppPath("await ContextBase.open({ name: 'a', apps: [{ path: '/', app: join(import.meta.dir, 'dist') }] })")).toBe(true)
    expect(atAppPath("await ContextBase.open({ name: 'a', files: [{ path: '/', folder: 'x' }] })")).toBe(true)
    expect(atAppPath("await ContextBase.open({ name: 'a', apps: [{ path: '/spa', app: 'x' }, { 'path': '//', app: 'y' }] })")).toBe(true)
    expect(atAppPath("const apps = [{ path: '/', app: 'x' }]; await ContextBase.open({ name: 'a', apps })")).toBe(true)
    expect(atAppPath("const spa = { path: '/', app: 'x' } as const; await ContextBase.open({ 'apps': [spa] })")).toBe(true)
    expect(atAppPath("const options = { name: 'a', apps: [{ path: '/', app: 'x' }] } as const; await ContextBase.open(options)")).toBe(true)
    expect(atAppPath("const options = { files: [{ path: '/', folder: 'x' }] } satisfies Opts; await ContextBase.open(options)")).toBe(true)
    expect(atAppPath("const options: Opts = { apps: [{ path: '/', app: 'x' }] }; async function f() { await ContextBase.open(options) }")).toBe(true)
    const onAuth = (open: string) => `import { Auth_Context as Newt_Auth_Context } from '@newt-js/auth'\nexport class Auth_Context extends Newt_Auth_Context {\n  static override async open(platform, place) {\n    ${open}\n  }\n}`
    expect(atAppPath(onAuth("return super.open(platform, place, site, join(import.meta.dir, 'dist'))"))).toBe(true)
    expect(atAppPath(onAuth('return super.open(platform, place, site)'))).toBe(false)
    expect(atAppPath(onAuth('return super.open(platform, place, site, undefined)'))).toBe(false)
  })

  test('what it cannot read counts as there: a list or an entry made elsewhere, a spread, a path not written as a string', () => {
    expect(atAppPath("await ContextBase.open({ apps: appsOf(x) })")).toBe(true)
    expect(atAppPath("async function f(apps) { await ContextBase.open({ apps }) }")).toBe(true)
    expect(atAppPath("await ContextBase.open({ apps: [...others] })")).toBe(true)
    expect(atAppPath("await ContextBase.open({ apps: [spa] })")).toBe(true)
    expect(atAppPath("await ContextBase.open({ files: [{ ...docs, path: '/docs' }] })")).toBe(true)
    expect(atAppPath("await ContextBase.open({ apps: [{ path: SPA_PATH, app: 'x' }] })")).toBe(true)
    expect(atAppPath("const ROOT = '/'\nawait ContextBase.open({ apps: [{ path: ROOT, app: 'x' }] })")).toBe(true)
    expect(atAppPath("async function f(path) { await ContextBase.open({ apps: [{ path, app: 'x' }] }) }")).toBe(true)
    expect(atAppPath("await ContextBase.open({ apps: dev ? [{ path: '/spa', app: 'x' }] : [] })")).toBe(true)
    expect(atAppPath("await ContextBase.open({ apps: [{ app: 'x' }] })")).toBe(true)
  })

  test('none: paths of their own, an empty list, apps: undefined, its site\'s app path, a same-named variable elsewhere, super.open without an app', () => {
    expect(atAppPath("await ContextBase.open({ apps: [{ path: '/spa', app: 'x' }], files: [{ path: `/docs/`, folder: 'y' }] })")).toBe(false)
    expect(atAppPath("const spa = { path: '/spa', app: 'x' }\nawait ContextBase.open({ apps: [spa] })")).toBe(false)
    expect(atAppPath("const SPA_PATH = '/spa'\nawait ContextBase.open({ apps: [{ path: SPA_PATH, app: 'x' }] })")).toBe(false)
    expect(atAppPath("await ContextBase.open({ name: 'a', apps: [], files: undefined })")).toBe(false)
    expect(atAppPath("await ContextBase.open({ site: { app: '/x' } })")).toBe(false)
    expect(atAppPath("await ContextBase.open({ name: 'a', app: 'x' })")).toBe(false)
    expect(atAppPath("function f() { const options = { apps: [{ path: '/', app: 'x' }] } }\nconst options = { name: 'a' }\nawait ContextBase.open(options)")).toBe(false)
    expect(atAppPath("class A extends Other { static open() { return super.open(platform, place, site, 'x') } }")).toBe(false)
    expect(atAppPath("const apps = undefined\nawait ContextBase.open({ name: 'a', apps })")).toBe(false)
    expect(atAppPath("let apps\nawait ContextBase.open({ name: 'a', apps })")).toBe(false)
    expect(atAppPath("const options = { apps: [{ path: '/', app: 'x' }] }\nasync function f({ options }) { await ContextBase.open(options) }")).toBe(false)
    expect(atAppPath("// apps: [{ path: '/' }]\nawait ContextBase.open({ name: 'a' })")).toBe(false)
  })

  test('the adapter of its storage given as files, as it was named before: the call of one it imports from newt\'s core, never one of its own', () => {
    const asStorage = (code: string) => contextScreens(code).filesAsStorage
    const local = "import { localFiles } from '@newt-js/core/files/local'\n"
    expect(asStorage(`${local}await ContextBase.open({ name: 'a', files: localFiles() })`)).toBe(true)
    expect(asStorage("import { s3Files } from '@newt-js/core/files/s3'\nconst options = { files: s3Files() }\nawait ContextBase.open(options)")).toBe(true)
    expect(asStorage("import { memoryFiles } from '@newt-js/core'\nawait ContextBase.open({ files: memoryFiles() as never })")).toBe(true)
    expect(asStorage(`${local}await ContextBase.open({ name: 'a', storage: localFiles(), files: [{ path: '/docs', folder: 'x' }] })`)).toBe(false)
    expect(asStorage(`${local}await ContextBase.open({ files: docsFolders() })`)).toBe(false)
    expect(asStorage(`${local}await ContextBase.open({ files: [{ path: '/docs', folder: 'x' }].map(each => each) })`)).toBe(false)
    expect(asStorage("import { localFiles } from './mine'\nawait ContextBase.open({ files: localFiles() })")).toBe(false)
    expect(asStorage(`${local}other.open({ files: localFiles() })`)).toBe(false)
  })

  test('pages given: pagesAt, or its base\'s pages assigned; never another pages', () => {
    expect(pages("context.base.pages = await pagesAt(P, '/', {})")).toBe(true)
    expect(pages('base.pages = router')).toBe(true)
    expect(pages('context.base.pages ??= router')).toBe(true)
    expect(pages('this.pages = 3')).toBe(false)
    expect(pages('book.pages = 300')).toBe(false)
  })

  test('its site\'s app path, when the one ContextBase.open writes it as it is; none for siteOf, a let, a spread or two opens', () => {
    const siteApp = (code: string) => contextScreens(code).siteApp
    expect(siteApp("await ContextBase.open({ name: 'ws', site: { host: 'x', app: '', api: '/api' } })")).toBe('')
    expect(siteApp("const site = { app: '/sales', api: '/sales/api' } as const\nawait ContextBase.open({ name: 'sales', site })")).toBe('/sales')
    expect(siteApp("const options = { site: { app: '/back/office' } }\nawait ContextBase.open(options)")).toBe('/back/office')
    // A / at its end is none, as ContextBase takes the site: `/` is the root.
    expect(siteApp("await ContextBase.open({ site: { app: '/' } })")).toBe('')
    expect(siteApp("await ContextBase.open({ site: { app: '/sales/' } })")).toBe('/sales')
    // What it does not read: .env moves siteOf's, a path that is not one, what may change, two opens.
    expect(siteApp("import { siteOf } from '@newt-js/core/http'\nawait ContextBase.open({ site: siteOf('sales') })")).toBeUndefined()
    expect(siteApp("await ContextBase.open({ site: { app: 'sales' } })")).toBeUndefined()
    expect(siteApp("await ContextBase.open({ site: { app: Bun.env.APP } })")).toBeUndefined()
    expect(siteApp("let site = { app: '/sales' }\nsite = { app: '/' }\nawait ContextBase.open({ site })")).toBeUndefined()
    expect(siteApp("await ContextBase.open({ site: { ...given, app: '/sales' } })")).toBeUndefined()
    expect(siteApp("async function f(site) { await ContextBase.open({ site }) }")).toBeUndefined()
    expect(siteApp("await ContextBase.open({ site: { app: '/a' } })\nawait ContextBase.open({ site: { app: '/b' } })")).toBeUndefined()
    expect(siteApp("await ContextBase.open({ name: 'a' })")).toBeUndefined()
  })
})

describe('linkStep', () => {
  test('a template of a page\'s whole path, its site\'s app path in it; of its path, under that one, when newt cannot read it', () => {
    const whole = "link to it with its whole path as a string, its site's app path in it: "
    expect(linkStep('ws', '', '/orders')).toBe(`${whole}\`/orders\``)
    expect(linkStep('ws', '', '/')).toBe(`${whole}\`/\``)
    expect(linkStep('sales', '/sales', '/')).toBe(`${whole}\`/sales\``)
    expect(linkStep('sales', "/o'neil", '/orders/:id/lines/:lineId')).toBe(`${whole}\`/o'neil/orders/\${id}/lines/\${lineId}\``)
    expect(linkStep('back-office', undefined, '/orders/:id')).toBe("link to it with its path as a string under its site's app path, which newt cannot read here (siteOf's is /back-office unless BACK_OFFICE_HOST or BACK_OFFICE_APP say otherwise): `/orders/${id}`")
  })
})
