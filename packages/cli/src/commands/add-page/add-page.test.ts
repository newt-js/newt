import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { join }           from 'node:path'
// --------------------------------------------------------
import { checkGenerated } from '../../testing/testing'
import { moduleProject }  from '../../testing/testing'
import { run }            from '../../testing/testing'
import { ADD_ACTION }     from '../add-action/add-action'
import { ADD_CONTEXT }    from '../add-context/add-context'
import { ADD_REGION }     from '../add-region/add-region'
import { ADD_PAGE }       from './add-page'

const PAGES = 'src/contexts/sales/pages'

/** A backend whose context sales has pages, and a module order with a use case that takes an input of its contract. */
async function withPages(): Promise<string> {
  const backend = await moduleProject()
  await Bun.write(join(backend, PAGES, 'layout.tsx'), 'export default () => null\n')
  const module = join(backend, 'src/contexts/sales/modules/order')
  await Bun.write(join(module, 'order.contract.ts'), `${await Bun.file(join(module, 'order.contract.ts')).text()}\nexport const OrderPlaceInput = OrderCreateInput\nexport type OrderPlaceInput = z.input<typeof OrderPlaceInput>\n`)
  const code = await Bun.file(join(module, 'order.module.ts')).text()
  await Bun.write(join(module, 'order.module.ts'), code.replace(/\n}\s*$/, '\n\n  async place(input: OrderPlaceInput): Promise<void> {}\n\n  async note(text: string): Promise<void> {}\n\n  async stats(filter: { a: string }, more: number): Promise<void> {}\n}\n'))
  return backend
}

const read = (backend: string, file: string) => Bun.file(join(backend, PAGES, file)).text()

describe('newt add page, region and action', () => {
  test('a backend\'s first page makes it take pages: the kit, the JSX, its layout and its wiring; its lint, types and tests pass, and it serves it', async () => {
    const backend = await moduleProject()
    const output = (await run(ADD_PAGE, ['sales/orders'], backend)).text
    expect(output).toStartWith([
      '  updated  package.json',
      '  updated  tsconfig.json',
      '  created  src/contexts/sales/pages/layout.tsx',
      '  created  src/contexts/sales/pages/orders/page.tsx',
      '  updated  src/contexts/sales/sales.context.ts',
      '',
      'Next steps:',
      '  bun install: the kit and the JSX its pages are written in',
    ].join('\n'))
    const manifest = await Bun.file(join(backend, 'package.json')).json() as { dependencies: Record<string, string> }
    expect(Object.keys(manifest.dependencies)).toEqual(['@newt-js/core', '@newt-js/html', '@newt-js/ui-basecoat', 'zod'])
    expect(manifest.dependencies['@newt-js/html']).toBe(manifest.dependencies['@newt-js/core'])
    // JSX compiled as react-jsx, each page saying it is @newt-js/html's: never the backend's own JSX.
    const tsconfig = await Bun.file(join(backend, 'tsconfig.json')).json() as { compilerOptions: Record<string, string>, include: string[] }
    expect(tsconfig.compilerOptions.jsx).toBe('react-jsx')
    expect(tsconfig.compilerOptions.jsxImportSource).toBeUndefined()
    expect(tsconfig.include).toEqual(['**/*.ts', '**/*.tsx'])
    expect(await read(backend, 'layout.tsx')).toStartWith('/** @jsxImportSource @newt-js/html */\nimport { layout }   from \'@newt-js/core/http\'')
    expect(await read(backend, 'layout.tsx')).toContain('<Document lang="en" title="Sales" stylesheet={stylesheet} datastar={datastar} live={live}>')
    expect(await read(backend, 'orders/page.tsx')).toStartWith('/** @jsxImportSource @newt-js/html */\n')

    // The second, only its page: the rest takes pages already.
    expect((await run(ADD_PAGE, ['sales/invoices'], backend)).text).toStartWith('  created  src/contexts/sales/pages/invoices/page.tsx\n\nNext steps:\n  compose it')
    expect((await run(ADD_REGION, ['sales/orders', 'order-lines'], backend)).code).toBe(0)
    expect(await read(backend, 'orders/order-lines.region.tsx')).toStartWith('/** @jsxImportSource @newt-js/html */\n')

    expect(await checkGenerated(backend)).toEqual([])
    // At a port of its own, which it says as it listens: no other can take it first.
    const server = Bun.spawn([process.execPath, 'src/index.ts'], { cwd: backend, env: { ...Bun.env, PORT: '0' }, stdout: 'pipe', stderr: 'pipe' })
    let said = ''
    try {
      const reader = server.stdout.getReader()
      while (!/Listening on (\S+)/.test(said)) {
        const { value, done } = await reader.read()
        if (done) break
        said += new TextDecoder().decode(value)
      }
      const url = /Listening on (\S+)/.exec(said)?.[1]
      if (url === undefined) {
        server.kill()
        throw new Error(`It did not listen:\n${said}${await new Response(server.stderr).text()}`)
      }
      const page = await (await fetch(new URL('sales/orders', url))).text()
      expect(page, said).toStartWith('<!DOCTYPE html><html lang="en"><head>')
      expect(page).toContain('<title>Sales</title>')
      expect(page).toContain('<h2>Orders</h2>')
    } finally {
      server.kill()
    }
  }, 60_000)

  test('beside a context with a React app, its pages and the app both compile: the backend\'s JSX stays React\'s', async () => {
    const backend = await moduleProject()
    const tsconfig = join(backend, 'tsconfig.json')
    const config = await Bun.file(tsconfig).json() as { compilerOptions: Record<string, unknown>, include: string[] }
    await Bun.write(tsconfig, JSON.stringify({ ...config, compilerOptions: { ...config.compilerOptions, lib: ['ESNext', 'DOM'], jsx: 'react-jsx' }, include: ['**/*.ts', '**/*.tsx'] }, null, 2))
    const manifest = join(backend, 'package.json')
    const json = await Bun.file(manifest).json() as { devDependencies: Record<string, string> }
    await Bun.write(manifest, JSON.stringify({ ...json, devDependencies: { ...json.devDependencies, 'react': '19.3.1', '@types/react': '19.3.3' } }, null, 2))
    await Bun.write(join(backend, 'src/contexts/ws/app/app.tsx'), 'import { useState } from \'react\'\n\nexport function App() {\n  const [count] = useState(0)\n  return <main>{count}</main>\n}\n')
    const before = await Bun.file(tsconfig).text()

    expect((await run(ADD_PAGE, ['sales/orders'], backend)).text).toStartWith('  updated  package.json\n  created  src/contexts/sales/pages/layout.tsx\n')
    expect(await Bun.file(tsconfig).text()).toBe(before)
    expect(await checkGenerated(backend, { tests: false, lint: false })).toEqual([])
  }, 60_000)

  test('a tsconfig that takes .tsx, or whose include it inherits, keeps it; JSX it compiles otherwise is told, and left', async () => {
    const backend = await moduleProject()
    const tsconfig = join(backend, 'tsconfig.json')
    await Bun.write(join(backend, 'tsconfig.base.json'), JSON.stringify({ compilerOptions: { jsx: 'preserve' }, include: ['**/*.ts'] }))
    await Bun.write(tsconfig, JSON.stringify({ extends: './tsconfig.base.json' }, null, 2))
    const report = JSON.parse((await run(ADD_PAGE, ['sales/orders', '--json'], backend)).text) as { warnings: string[] }
    expect(report.warnings).toEqual(['tsconfig.json compiles JSX as Preserve: pages need react-jsx, with their /** @jsxImportSource @newt-js/html */; newt left it as it is'])
    expect(await Bun.file(tsconfig).text()).toBe(JSON.stringify({ extends: './tsconfig.base.json' }, null, 2))
  })

  test('the kit and the JSX at the spec the backend gives core; its layout titled with its context\'s words', async () => {
    const backend = await moduleProject()
    expect((await run(ADD_CONTEXT, ['back-office'], backend)).code).toBe(0)
    const manifest = join(backend, 'package.json')
    const json = await Bun.file(manifest).json() as { dependencies: Record<string, string> }
    await Bun.write(manifest, JSON.stringify({ ...json, dependencies: { ...json.dependencies, '@newt-js/core': 'link:@newt-js/core' } }, null, 2))
    expect((await run(ADD_PAGE, ['back-office/clients'], backend)).code).toBe(0)
    expect((await Bun.file(manifest).json() as { dependencies: Record<string, string> }).dependencies).toMatchObject({ '@newt-js/html': 'link:@newt-js/html', '@newt-js/ui-basecoat': 'link:@newt-js/ui-basecoat' })
    expect(await Bun.file(join(backend, 'src/contexts/back-office/pages/layout.tsx')).text()).toContain('title="Back office"')
  })

  test('a spec of core it cannot say for the kit, newt\'s own; a folder named core, the kit\'s beside it', async () => {
    const { version } = await Bun.file(join(import.meta.dir, '../../../package.json')).json() as { version: string }
    for (const [core, html] of [
      ['file:../newt/packages/core', 'file:../newt/packages/html'],
      ['workspace:*', 'workspace:*'],
      ['1.2.3', '1.2.3'],
      ['file:../newt-core-1.0.0.tgz', `^${version}`],
      ['file:./vendor/newt-core', `^${version}`],
      ['github:newt-js/newt', `^${version}`],
      ['https://example.com/core.tgz', `^${version}`],
    ]) {
      const backend = await moduleProject()
      const manifest = join(backend, 'package.json')
      const json = await Bun.file(manifest).json() as { dependencies: Record<string, string> }
      await Bun.write(manifest, JSON.stringify({ ...json, dependencies: { ...json.dependencies, '@newt-js/core': core } }, null, 2))
      expect((await run(ADD_PAGE, ['sales/orders'], backend)).code).toBe(0)
      expect((await Bun.file(manifest).json() as { dependencies: Record<string, string> }).dependencies['@newt-js/html'], core).toBe(html!)
    }
  })

  test('a tsconfig that sets a jsxImportSource is told to take it out, and left', async () => {
    const backend = await moduleProject()
    const tsconfig = join(backend, 'tsconfig.json')
    const config = await Bun.file(tsconfig).json() as { compilerOptions: Record<string, unknown> }
    await Bun.write(tsconfig, JSON.stringify({ ...config, compilerOptions: { ...config.compilerOptions, jsx: 'react-jsx', jsxImportSource: '@newt-js/html' } }, null, 2))
    const report = JSON.parse((await run(ADD_PAGE, ['sales/orders', '--json'], backend)).text) as { warnings: string[] }
    expect(report.warnings).toEqual(['tsconfig.json sets jsxImportSource to @newt-js/html, which every .tsx without a pragma of its own takes: take it out; pages say theirs, /** @jsxImportSource @newt-js/html */, and a React app takes React\'s'])
  })

  test('a page at its folders\' path, composed of the kit, with its region and an action that calls one use case', async () => {
    const backend = await withPages()

    expect((await run(ADD_PAGE, ['sales/orders/[id]'], backend)).code).toBe(0)
    expect((await run(ADD_REGION, ['sales/orders/[id]', 'order-lines'], backend)).code).toBe(0)
    expect((await run(ADD_ACTION, ['sales/orders/[id]', 'place-order', '--calls', 'order.place'], backend)).code).toBe(0)
    expect((await run(ADD_ACTION, ['sales/orders/[id]', 'note-order', '--calls', 'order.note'], backend)).code).toBe(0)

    const page = await read(backend, 'orders/[id]/page.tsx')
    expect(page).toContain('import { Card } from \'@newt-js/ui-basecoat\'')
    expect(page).toContain('<Card title="Orders">')
    const region = await read(backend, 'orders/[id]/order-lines.region.tsx')
    expect(region).toContain('import { region } from \'@newt-js/core/http\'\nimport { Stack }  from \'@newt-js/ui-basecoat\'')
    expect(region).toContain('export const OrderLines = region(\'order-lines\', {')
    const placed = await read(backend, 'orders/[id]/place-order.action.ts')
    expect(placed).toContain('import type { Order_Module } from \'../../../modules/order/order.module\'')
    expect(placed).toContain('import { OrderPlaceInput }   from \'../../../modules/order/order.contract\'')
    expect(placed).toContain('export const placeOrder = action(\n  OrderPlaceInput,\n  (input, { modules: { order } }: ActionProps<{ order: Order_Module }>) => order.place(input),\n)')
    // A use case that takes one value: the action's schema is that value, by its name.
    expect(await read(backend, 'orders/[id]/note-order.action.ts')).toContain('  z.object({ text: z.string() }),\n  ({ text }, { modules: { order } }: ActionProps<{ order: Order_Module }>) => order.note(text),')
    // One that takes what no action sends as it is: it says so, and writes nothing.
    expect((await run(ADD_ACTION, ['sales/orders/[id]', 'stats', '--calls', 'order.stats'], backend)).text).toStartWith('Order_Module.stats takes 2 inputs, which an action cannot send as it is')
    expect(await Bun.file(join(backend, PAGES, 'orders/[id]/stats.action.ts')).exists()).toBe(false)
  })

  test('its first page, at its context\'s root; and a page links to another by its path, with no file of paths', async () => {
    const backend = await withPages()

    expect((await run(ADD_PAGE, ['sales'], backend)).code).toBe(0)
    expect(await read(backend, 'page.tsx')).toContain('<Card title="Home">')
    const added = await run(ADD_PAGE, ['sales/orders/[id]'], backend)
    expect(added.code).toBe(0)
    expect(added.text).toContain('link to it with its path as a string under its site\'s app path, which newt cannot read here (siteOf\'s is /sales unless SALES_HOST or SALES_APP say otherwise): `/orders/${id}`')
    expect(await Bun.file(join(backend, PAGES, 'pages.gen.ts')).exists()).toBe(false)
  })

  test('says what is wrong: no pages, a folder that is not one, a module or a use case that is not there', async () => {
    const backend = await withPages()
    expect((await run(ADD_REGION, ['sales/orders', 'order-lines'], backend)).text).toBe('orders has no page.tsx: add it first with newt add page sales/orders')
    expect((await run(ADD_PAGE, ['sales/orders'], backend)).code).toBe(0)
    expect((await run(ADD_PAGE, ['shop/orders'], backend)).text).toBe('The backend has no context shop: add it with newt add context shop')
    expect((await run(ADD_PAGE, ['sales/Orders'], backend)).text).toStartWith('\'Orders\' cannot be a folder of pages')
    expect((await run(ADD_REGION, ['sales/orders', 'OrderLines'], backend)).text).toStartWith('\'OrderLines\' cannot name a region')
    expect((await run(ADD_ACTION, ['sales/orders', 'pay'], backend)).text).toStartWith('newt add action needs --calls <module>.<useCase>')
    expect((await run(ADD_ACTION, ['sales/orders', 'pay', '--calls', 'invoice.pay'], backend)).text).toBe('The context has no module invoice: order')
    expect((await run(ADD_ACTION, ['sales/orders', 'pay', '--calls', 'order.pay'], backend)).text).toBe('Order_Module has no use case pay: add it with newt add use-case')
  })

  test('its context\'s first page wires its pages into its open, once; a second page, or pages wired by hand, leave it as it is', async () => {
    const backend = await withPages()
    const context = join(backend, 'src/contexts/sales/sales.context.ts')
    const before = await Bun.file(context).text()

    expect((await run(ADD_PAGE, ['sales/orders'], backend)).text).toContain('updated  src/contexts/sales/sales.context.ts')
    const wired = await Bun.file(context).text()
    expect(wired).toContain('import { pagesAt }        from \'@newt-js/core/http\'')
    expect(wired).toContain('import { basecoat }       from \'@newt-js/ui-basecoat\'')
    expect(wired).toContain('const MIGRATIONS_FOLDER = join(import.meta.dir, \'migrations\')\nconst PAGES_FOLDER = join(import.meta.dir, \'pages\')\n')
    expect(wired).toContain('    const context = Sales_Context.initialize(base)\n    context.base.pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })\n    return context\n')

    expect((await run(ADD_PAGE, ['sales/invoices'], backend)).text).not.toContain('sales.context.ts')
    expect(await Bun.file(context).text()).toBe(wired)

    // Wired by hand, in its own words: newt sees pagesAt, and adds nothing.
    const byHand = before.replace('    return context', '    base.pages = await pagesAt(join(import.meta.dir, \'pages\'), \'/sales\', { context })\n    return context')
    await Bun.write(context, byHand)
    expect((await run(ADD_PAGE, ['sales/customers'], backend)).code).toBe(0)
    expect(await Bun.file(context).text()).toBe(byHand)
  })

  test('a context with an app or files at its site\'s app path has no pages: add page, region and action refuse, and write nothing', async () => {
    const backend = await withPages()
    expect((await run(ADD_PAGE, ['sales/orders'], backend)).code).toBe(0)
    const context = join(backend, 'src/contexts/sales/sales.context.ts')
    const plain = (await Bun.file(context).text()).replace(/\n {4}context\.base\.pages = .*/, '')
    const refused = 'sales serves an app or files at its site\'s app path, or newt cannot read where: that path takes its pages or one of them, never both; give them a path of their own, as { path: \'/spa\', … }'
    // In the call, and in the options it is given; never its site's app path, nor an app at a path of its own.
    const withApp = plain.replace('      site,\n', '      site,\n      apps: [{ path: \'/\', app: join(import.meta.dir, \'../../../dist/sales\') }],\n')
    const byOptions = withApp.replace('const base = await ContextBase.open({', 'const options = {').replace('    })\n    base.router', '    }\n    const base = await ContextBase.open(options)\n    base.router')
    expect(byOptions).toContain('    }\n    const base = await ContextBase.open(options)\n')
    for (const code of [withApp, byOptions]) {
      await Bun.write(context, code)
      expect((await run(ADD_PAGE, ['sales/invoices'], backend)).text).toBe(refused)
      expect((await run(ADD_REGION, ['sales/orders', 'order-lines'], backend)).text).toBe(refused)
      expect((await run(ADD_ACTION, ['sales/orders', 'place-order', '--calls', 'order.place'], backend)).text).toBe(refused)
      expect(await Bun.file(join(backend, PAGES, 'invoices/page.tsx')).exists()).toBe(false)
      expect(await Bun.file(context).text()).toBe(code)
    }
    // A context written before: its storage given as files.
    const before = plain.replace('storage: localFiles()', 'files: localFiles()')
    expect(before).toContain('files: localFiles()')
    await Bun.write(context, before)
    expect((await run(ADD_PAGE, ['sales/invoices'], backend)).text).toBe('sales gives ContextBase.open its storage as files, as files: localFiles(): its adapter is now storage, storage: localFiles(); files are folders served as they are, files: [{ path: \'/docs\', folder }]')
    await Bun.write(context, plain.replace('      site,\n', '      site: { host: undefined, app: \'\', api: \'/api\' } as never,\n      apps: [{ path: \'/spa\', app: join(import.meta.dir, \'../../../dist/sales\') }],\n'))
    expect((await run(ADD_PAGE, ['sales/invoices'], backend)).code).toBe(0)
  })
})
