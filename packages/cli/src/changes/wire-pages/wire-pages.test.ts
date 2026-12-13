import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
// --------------------------------------------------------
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
  const outcome = await wirePages({ action: 'wire-pages', path: 'c.ts' }, files)
  return { outcome, text: await files.read('c.ts') }
}

describe('wirePages', () => {
  test('wires before the return that ends its static open, by what it keeps the context in; PAGES above the class\'s comment', async () => {
    const { outcome, text } = await wired(BY_HAND)
    expect(outcome.status).toBe('updated')
    expect(text).toContain("import { basecoat } from '@newt-js/ui-basecoat'")
    expect(text).toContain("import { join } from 'node:path'")
    expect(text).toContain("import { pagesAt } from '@newt-js/core/http'")
    expect(text).toContain("const PAGES = join(import.meta.dir, 'pages')\n\n/** Notes: what people write down. */\nexport class Notes_Context")
    expect(text).toContain('  static helper(context: Notes_Context): Notes_Context {\n    return context\n  }')
    expect(text).toContain('    ctx.base.pages = await pagesAt(PAGES, ctx.base.site.app, { ui: basecoat, context: ctx })\n    return ctx\n')
    // Run again: wired, it changes nothing.
    expect((await wired(text!)).outcome.status).toBe('skipped')
  })

  test('reuses a PAGES that says the same; refuses one of its own', async () => {
    const same = BY_HAND.replace('/** Notes', 'const PAGES = join(import.meta.dir, "pages")\n\n/** Notes')
    expect((await wired(same)).text!.match(/const PAGES/g)).toHaveLength(1)
    const other = await wired(BY_HAND.replace('/** Notes', 'const PAGES = 3\n\n/** Notes'))
    expect(other.outcome.failed).toBe(true)
    expect(other.outcome.warnings[0]).toBe("c.ts has a PAGES of its own, so newt did not wire its pages: rename it, then run newt add page again; newt's is const PAGES = join(import.meta.dir, 'pages')")
  })

  test('where its open does not end returning its context, it says all there is to write', async () => {
    const { outcome } = await wired(BY_HAND.replace('    return ctx\n', '    return Promise.resolve(ctx)\n'))
    expect(outcome.failed).toBe(true)
    expect(outcome.warnings[0]).toBe("c.ts has no static open that ends returning its context, so newt did not wire its pages: add import { pagesAt } from '@newt-js/core/http'; import { basecoat } from '@newt-js/ui-basecoat'; import { join } from 'node:path'; const PAGES = join(import.meta.dir, 'pages'); and in its open, before it returns the context, context.base.pages = await pagesAt(PAGES, context.base.site.app, { ui: basecoat, context })")
  })
})

describe('contextScreens', () => {
  const app = (code: string) => contextScreens(code).app
  const pages = (code: string) => contextScreens(code).pages

  test('an app given to ContextBase.open, in the call or in the options by their scope, or to super.open', () => {
    expect(app("await ContextBase.open({ name: 'a', app: join(import.meta.dir, 'dist') })")).toBe(true)
    expect(app("const app = 'x'; await ContextBase.open({ name: 'a', app })")).toBe(true)
    expect(app("await ContextBase.open({ 'app': Bun.env.APP })")).toBe(true)
    expect(app("const options = { name: 'a', app: 'x' } as const; await ContextBase.open(options)")).toBe(true)
    expect(app("const options = { name: 'a', app: 'x' } satisfies Opts; await ContextBase.open(options)")).toBe(true)
    expect(app("const options: Opts = { app: 'x' }; async function f() { await ContextBase.open(options) }")).toBe(true)
    const onAuth = (open: string) => `import { Auth_Context as Newt_Auth_Context } from '@newt-js/auth'\nexport class Auth_Context extends Newt_Auth_Context {\n  static override async open(platform, place) {\n    ${open}\n  }\n}`
    expect(app(onAuth("return super.open(platform, place, site, join(import.meta.dir, 'dist'))"))).toBe(true)
    expect(app(onAuth('return super.open(platform, place, site)'))).toBe(false)
    expect(app(onAuth('return super.open(platform, place, site, undefined)'))).toBe(false)
  })

  test('none: its site\'s app path, app: undefined, a same-named variable elsewhere, super.open without an app', () => {
    expect(app("await ContextBase.open({ site: { app: '/x' } })")).toBe(false)
    expect(app("await ContextBase.open({ name: 'a', app: undefined })")).toBe(false)
    expect(app("function f() { const options = { app: 'x' } }\nconst options = { name: 'a' }\nawait ContextBase.open(options)")).toBe(false)
    expect(app("class A extends Other { static open() { return super.open(platform, place, site, 'x') } }")).toBe(false)
    expect(app("const app = undefined\nawait ContextBase.open({ name: 'a', app })")).toBe(false)
    expect(app("let app\nawait ContextBase.open({ name: 'a', app })")).toBe(false)
    expect(app("const options = { app: 'x' }\nasync function f({ options }) { await ContextBase.open(options) }")).toBe(false)
    expect(app("const options = { app: 'x' }\nasync function f([options]) { await ContextBase.open(options) }")).toBe(false)
    expect(app("// app: 'x'\nawait ContextBase.open({ name: 'a' })")).toBe(false)
  })

  test('pages given: pagesAt, or its base\'s pages assigned; never another pages', () => {
    expect(pages("context.base.pages = await pagesAt(P, '/', {})")).toBe(true)
    expect(pages('base.pages = router')).toBe(true)
    expect(pages('context.base.pages ??= router')).toBe(true)
    expect(pages('this.pages = 3')).toBe(false)
    expect(pages('book.pages = 300')).toBe(false)
  })
})
