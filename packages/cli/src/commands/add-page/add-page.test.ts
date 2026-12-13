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
import { ADD_DIALOG }     from '../add-dialog/add-dialog'
import { ADD_FORM }       from '../add-form/add-form'
import { ADD_REGION }     from '../add-region/add-region'
import { ADD_PAGE }       from './add-page'

const PAGES = 'src/contexts/sales/pages'

/** A backend whose context sales has pages, and a module order with a use case that takes an input of its contract. */
async function withPages(): Promise<string> {
  const backend = await moduleProject()
  const module = join(backend, 'src/contexts/sales/modules/order')
  await Bun.write(join(module, 'order.contract.ts'), `${await Bun.file(join(module, 'order.contract.ts')).text()}\nexport const OrderPlaceInput = OrderCreateInput\nexport type OrderPlaceInput = z.input<typeof OrderPlaceInput>\n`)
  const code = await Bun.file(join(module, 'order.module.ts')).text()
  await Bun.write(join(module, 'order.module.ts'), `import type { OrderPlaceInput } from './order.contract'\n${code}`.replace(/\n}\s*$/, '\n\n  async place(input: OrderPlaceInput): Promise<void> {}\n\n  async note(text: string): Promise<void> {}\n\n  async stats(filter: { a: string }, more: number): Promise<void> {}\n}\n'))
  return backend
}

const read = (backend: string, file: string) => Bun.file(join(backend, PAGES, file)).text()

describe('newt add page, region, action, dialog and form', () => {
  test('a backend\'s first page makes it take pages: the kit, the JSX, its page, its routes, its context\'s pages and their wiring; its lint, types and tests pass, and it serves it', async () => {
    const backend = await moduleProject()
    const output = (await run(ADD_PAGE, ['sales/orders'], backend)).text
    expect(output).toStartWith([
      '  updated  package.json',
      '  updated  tsconfig.json',
      '  created  src/contexts/sales/pages/orders/orders.page.tsx',
      '  created  src/contexts/sales/pages/orders/orders.page.routes.ts',
      '  created  src/contexts/sales/pages/sales.pages.ts',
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
    const page = await read(backend, 'orders/orders.page.tsx')
    expect(page).toStartWith('/** @jsxImportSource @newt-js/html */\nimport { page }     from \'@newt-js/core/http\'')
    expect(page).toContain('export const OrdersPage = page(({ stylesheet, datastar, live }) => (\n  <Document lang="en" title="Orders" stylesheet={stylesheet} datastar={datastar} live={live}>')
    expect(await read(backend, 'orders/orders.page.routes.ts')).toContain('export function registerOrdersPage<Path extends string>(page: HttpGroup<Path>): void {\n  page.get(\'\', OrdersPage)\n}')
    expect(await read(backend, 'sales.pages.ts')).toContain('import { registerOrdersPage } from \'./orders/orders.page.routes\'')
    expect(await read(backend, 'sales.pages.ts')).toContain('export function registerSalesPages(router: HttpRouter): void {\n  registerOrdersPage(router.group(\'/orders\'))\n}')

    // The second, its page, registered: the rest takes pages already.
    expect((await run(ADD_PAGE, ['sales/invoice', '--path', '/invoices/:invoiceId'], backend)).text).toStartWith([
      '  created  src/contexts/sales/pages/invoice/invoice.page.tsx',
      '  created  src/contexts/sales/pages/invoice/invoice.page.routes.ts',
      '  updated  src/contexts/sales/pages/sales.pages.ts',
      '',
      'Next steps:',
      '  compose it',
    ].join('\n'))
    // Each one after the ones before.
    expect(await read(backend, 'sales.pages.ts')).toContain('  registerOrdersPage(router.group(\'/orders\'))\n  registerInvoicePage(router.group(\'/invoices/:invoiceId\'))\n}')
    // Again: there already, it changes nothing.
    expect((await run(ADD_PAGE, ['sales/invoice', '--path', '/invoices/:invoiceId'], backend)).text).not.toContain('updated')
    expect((await run(ADD_REGION, ['sales/orders/order-lines'], backend)).text).toStartWith('  created  src/contexts/sales/pages/orders/order-lines/order-lines.region.tsx\n  updated  src/contexts/sales/pages/orders/orders.page.routes.ts\n')
    expect(await read(backend, 'orders/order-lines/order-lines.region.tsx')).toStartWith('/** @jsxImportSource @newt-js/html */\n')
    expect(await read(backend, 'orders/orders.page.routes.ts')).toContain('import { OrderLinesRegion } from \'./order-lines/order-lines.region\'')
    expect(await read(backend, 'orders/orders.page.routes.ts')).toContain('  page.get(\'\', OrdersPage)\n  page.get(\'/order-lines\', OrderLinesRegion)\n}')
    expect((await run(ADD_DIALOG, ['sales/orders/create-order'], backend)).code).toBe(0)
    expect(await read(backend, 'orders/create-order/create-order.dialog.tsx')).toContain('export const createOrderDialog = dialog(\'createOrderDialog\')\n\n/** The create order dialog. */\nexport function CreateOrderDialog() {')
    expect((await run(ADD_ACTION, ['sales/orders/create-order/create-order', '--calls', 'order.create'], backend)).code).toBe(0)
    expect((await run(ADD_FORM, ['sales/orders/create-order/order-fields', '--action', 'create-order'], backend)).code).toBe(0)
    expect(await read(backend, 'orders/create-order/order-fields/order-fields.form.tsx')).toContain('import { CreateOrderAction } from \'../create-order.action\'')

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
      expect(page).toContain('<title>Orders</title>')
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

    expect((await run(ADD_PAGE, ['sales/orders'], backend)).text).toStartWith('  updated  package.json\n  created  src/contexts/sales/pages/orders/orders.page.tsx\n')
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

  test('the kit and the JSX at the spec the backend gives core; its page titled with its folder\'s words, its pages named as its context', async () => {
    const backend = await moduleProject()
    expect((await run(ADD_CONTEXT, ['back-office'], backend)).code).toBe(0)
    const manifest = join(backend, 'package.json')
    const json = await Bun.file(manifest).json() as { dependencies: Record<string, string> }
    await Bun.write(manifest, JSON.stringify({ ...json, dependencies: { ...json.dependencies, '@newt-js/core': 'link:@newt-js/core' } }, null, 2))
    expect((await run(ADD_PAGE, ['back-office/client-list'], backend)).code).toBe(0)
    expect((await Bun.file(manifest).json() as { dependencies: Record<string, string> }).dependencies).toMatchObject({ '@newt-js/html': 'link:@newt-js/html', '@newt-js/ui-basecoat': 'link:@newt-js/ui-basecoat' })
    expect(await Bun.file(join(backend, 'src/contexts/back-office/pages/client-list/client-list.page.tsx')).text()).toContain('title="Client list"')
    expect(await Bun.file(join(backend, 'src/contexts/back-office/pages/back-office.pages.ts')).text()).toContain('export function registerBackOfficePages(router: HttpRouter): void {')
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

  test('a page at its path, its params as :name, composed of the kit, with its region and actions that call one use case, each registered on its routes', async () => {
    const backend = await withPages()

    expect((await run(ADD_PAGE, ['sales/order', '--path', '/orders/:orderId'], backend)).code).toBe(0)
    expect((await run(ADD_REGION, ['sales/order/order-lines', '--path', '/lines'], backend)).code).toBe(0)
    expect((await run(ADD_ACTION, ['sales/order/place-order', '--calls', 'order.place'], backend)).code).toBe(0)
    expect((await run(ADD_ACTION, ['sales/order/order-lines/note-order', '--calls', 'order.note', '--path', '/note'], backend)).code).toBe(0)

    const page = await read(backend, 'order/order.page.tsx')
    expect(page).toContain('import { Card }     from \'@newt-js/ui-basecoat\'')
    expect(page).toContain('<Card title="Order">')
    const region = await read(backend, 'order/order-lines/order-lines.region.tsx')
    expect(region).toContain('import { region } from \'@newt-js/core/http\'\nimport { Stack }  from \'@newt-js/ui-basecoat\'')
    expect(region).toContain('export const OrderLinesRegion = region(\'order-lines\', {')
    const placed = await read(backend, 'order/place-order.action.ts')
    expect(placed).toContain('import type { Order_Module } from \'../../modules/order/order.module\'')
    expect(placed).toContain('import { OrderPlaceInput }   from \'../../modules/order/order.contract\'')
    expect(placed).toContain('export const PlaceOrderAction = action(\'place-order\', {\n  input: OrderPlaceInput,\n  run: (input, { modules: { order } }: ActionProps<{ order: Order_Module }>) => order.place(input),\n})')
    // A use case that takes one value: the action's schema is that value, by its name; beside what sends it.
    const noted = await read(backend, 'order/order-lines/note-order.action.ts')
    expect(noted).toContain('import type { Order_Module } from \'../../../modules/order/order.module\'')
    expect(noted).toContain('  input: z.object({ text: z.string() }),\n  run: ({ text }, { modules: { order } }: ActionProps<{ order: Order_Module }>) => order.note(text),')
    const routes = await read(backend, 'order/order.page.routes.ts')
    expect(routes).toContain('  page.get(\'/lines\', OrderLinesRegion)\n')
    expect(routes).toContain('  page.post(\'/place-order\', PlaceOrderAction)\n')
    expect(routes).toContain('  page.post(\'/note\', NoteOrderAction)\n')
    // At its page's own path, with /.
    expect((await run(ADD_ACTION, ['sales/order/edit-order', '--calls', 'order.note', '--path', '/'], backend)).code).toBe(0)
    expect(await read(backend, 'order/order.page.routes.ts')).toContain('  page.post(\'\', EditOrderAction)\n')
    expect(routes).toContain('import { NoteOrderAction }  from \'./order-lines/note-order.action\'')
    expect(routes).toContain('import { PlaceOrderAction } from \'./place-order.action\'')
    // One that takes what no action sends as it is: it says so, and writes nothing.
    expect((await run(ADD_ACTION, ['sales/order/stats', '--calls', 'order.stats'], backend)).text).toStartWith('Order_Module.stats takes 2 inputs, which an action cannot send as it is')
    expect(await Bun.file(join(backend, PAGES, 'order/stats.action.ts')).exists()).toBe(false)
    // Its types: its module's use cases, written here, are no module's as its lint wants them.
    expect(await checkGenerated(backend, { tests: false, lint: false })).toEqual([])
  }, 60_000)

  test('a page at its context\'s root; and a page links to another by its path, with no file of paths', async () => {
    const backend = await withPages()

    expect((await run(ADD_PAGE, ['sales/home', '--path', '/'], backend)).code).toBe(0)
    expect(await read(backend, 'home/home.page.tsx')).toContain('<Card title="Home">')
    expect(await read(backend, 'sales.pages.ts')).toContain('  registerHomePage(router.group(\'\'))\n')
    const added = await run(ADD_PAGE, ['sales/order', '--path', '/orders/:id'], backend)
    expect(added.code).toBe(0)
    expect(added.text).toContain('link to it with its path as a string under its site\'s app path, which newt cannot read here (siteOf\'s is /sales unless SALES_HOST or SALES_APP say otherwise): `/orders/${id}`')
    expect(await Bun.file(join(backend, PAGES, 'pages.gen.ts')).exists()).toBe(false)
  })

  test('says what is wrong: no page, a folder or a path that is not one, a module, a use case or an action that is not there', async () => {
    const backend = await withPages()
    expect((await run(ADD_REGION, ['sales/orders/order-lines'], backend)).text).toBe('orders is no page: it has no orders.page.routes.ts; add it first with newt add page sales/orders')
    expect((await run(ADD_PAGE, ['sales/orders'], backend)).code).toBe(0)
    expect((await run(ADD_PAGE, ['shop/orders'], backend)).text).toBe('The backend has no context shop: add it with newt add context shop')
    expect((await run(ADD_PAGE, ['sales/Orders'], backend)).text).toStartWith('\'Orders\' cannot be a folder of pages')
    expect((await run(ADD_PAGE, ['sales/orders/order'], backend)).text).toStartWith('newt add page takes the context and the page')
    expect((await run(ADD_PAGE, ['sales/order', '--path', '/orders/'], backend)).text).toStartWith('\'/orders/\' cannot be a page\'s path')
    expect((await run(ADD_REGION, ['sales/orders'], backend)).text).toStartWith('newt add region takes the context, the page and the region\'s folder')
    expect((await run(ADD_REGION, ['sales/orders/order-lines', '--path', 'lines'], backend)).text).toStartWith('\'lines\' cannot be a route of a page\'s')
    expect((await run(ADD_ACTION, ['sales/orders/pay'], backend)).text).toStartWith('newt add action needs --calls <module>.<useCase>')
    expect((await run(ADD_ACTION, ['sales/orders/pay', '--calls', 'invoice.pay'], backend)).text).toBe('The context has no module invoice: order')
    expect((await run(ADD_ACTION, ['sales/orders/pay', '--calls', 'order.pay'], backend)).text).toBe('Order_Module has no use case pay: add it with newt add use-case')
    expect((await run(ADD_FORM, ['sales/orders/pay-form', '--action', 'pay'], backend)).text).toBe('orders/pay-form has no pay.action.ts in its folder nor in one above it: add it first with newt add action sales/orders/pay-form/pay --calls <module>.<useCase>')
  })

  test('its context\'s first page wires its pages into its open, once; a second page, or pages wired by hand, leave it as it is', async () => {
    const backend = await withPages()
    const context = join(backend, 'src/contexts/sales/sales.context.ts')
    const before = await Bun.file(context).text()

    expect((await run(ADD_PAGE, ['sales/orders'], backend)).text).toContain('updated  src/contexts/sales/sales.context.ts')
    const wired = await Bun.file(context).text()
    expect(wired).toContain('import { pagesAt }            from \'@newt-js/core/http\'')
    expect(wired).toContain('import { basecoat }           from \'@newt-js/ui-basecoat\'')
    expect(wired).toContain('const MIGRATIONS_FOLDER = join(import.meta.dir, \'migrations\')\nconst PAGES_FOLDER = join(import.meta.dir, \'pages\')\n')
    expect(wired).toContain('import { registerSalesPages } from \'./pages/sales.pages\'')
    expect(wired).toContain('    const context = Sales_Context.initialize(base)\n    const pages = await pagesAt(PAGES_FOLDER, context.base.site.app, { ui: basecoat, context, authenticate })\n    registerSalesPages(pages)\n    context.base.pages = pages\n    return context\n')

    expect((await run(ADD_PAGE, ['sales/invoices'], backend)).text).not.toContain('sales.context.ts')
    expect(await Bun.file(context).text()).toBe(wired)

    // Wired by hand, in its own words: newt sees pagesAt and its registration, and adds nothing.
    const byHand = before.replace('    return context', '    base.pages = await pagesAt(join(import.meta.dir, \'pages\'), \'/sales\', { context })\n    registerSalesPages(base.pages)\n    return context')
    await Bun.write(context, byHand)
    expect((await run(ADD_PAGE, ['sales/customers'], backend)).code).toBe(0)
    expect(await Bun.file(context).text()).toBe(byHand)
  })

  test('a page goes behind the guard every page is behind; where newt cannot tell which, on the router, and it says it is guarded by none', async () => {
    const backend = await withPages()
    expect((await run(ADD_PAGE, ['sales/orders'], backend)).code).toBe(0)
    const file = join(backend, PAGES, 'sales.pages.ts')
    const plain = await Bun.file(file).text()
    const guarded = plain
      .replace('export function registerSalesPages', 'const signedIn = guard(() => undefined)\n\nexport function registerSalesPages')
      .replace('  registerOrdersPage(router.group(\'/orders\'))', '  const app = router.group(\'\', { middleware: signedIn })\n  registerOrdersPage(app.group(\'/orders\'))')
    await Bun.write(file, guarded)

    const inside = await run(ADD_PAGE, ['sales/invoices'], backend)
    expect(inside.text).toContain('it is behind the guard of app, as the other pages')
    expect(await Bun.file(file).text()).toContain('  registerOrdersPage(app.group(\'/orders\'))\n  registerInvoicesPage(app.group(\'/invoices\'))\n}')

    // A group of its own path: the page under it, at its path under the group's.
    await Bun.write(file, guarded.replace('router.group(\'\', { middleware: signedIn })', 'router.group(\'/admin\', { middleware: signedIn })').replace('app.group(\'/orders\')', 'app.group(\'/orders\')'))
    expect((await run(ADD_PAGE, ['sales/users', '--path', '/admin/users'], backend)).code).toBe(0)
    expect(await Bun.file(file).text()).toContain('  registerUsersPage(app.group(\'/users\'))\n')

    // A page outside the guard already: newt cannot tell, and says so.
    await Bun.write(file, guarded.replace('  registerOrdersPage(app.group', '  registerHomePage(router.group(\'\'))\n  registerOrdersPage(app.group'))
    const outside = JSON.parse((await run(ADD_PAGE, ['sales/customers', '--json'], backend)).text) as { warnings: string[] }
    expect(outside.warnings).toEqual(['src/contexts/sales/pages/sales.pages.ts registers its pages in a way newt cannot tell is behind a guard or not, so newt registered registerCustomersPage on router, guarded by none: anyone may open it. If not anyone may, move its line into the group of its guard, as app.group(\'/customers\') under const app = router.group(\'\', { middleware: signedIn })'])
    expect(await Bun.file(file).text()).toContain('  registerCustomersPage(router.group(\'/customers\'))\n}')
  })

  test('a context with an app or files at its site\'s app path has no pages: add page, region and action refuse, and write nothing', async () => {
    const backend = await withPages()
    expect((await run(ADD_PAGE, ['sales/orders'], backend)).code).toBe(0)
    const context = join(backend, 'src/contexts/sales/sales.context.ts')
    const plain = (await Bun.file(context).text()).replace(/\n {4}const pages = .*\n.*\n.*/, '')
    const refused = 'sales serves an app or files at its site\'s app path, or newt cannot read where: that path takes its pages or one of them, never both; give them a path of their own, as { path: \'/spa\', … }'
    // In the call, and in the options it is given; never its site's app path, nor an app at a path of its own.
    const withApp = plain.replace('      site,\n', '      site,\n      apps: [{ path: \'/\', app: join(import.meta.dir, \'../../../dist/sales\') }],\n')
    const byOptions = withApp.replace('const base = await ContextBase.open({', 'const options = {').replace('    })\n    base.router', '    }\n    const base = await ContextBase.open(options)\n    base.router')
    expect(byOptions).toContain('    }\n    const base = await ContextBase.open(options)\n')
    for (const code of [withApp, byOptions]) {
      await Bun.write(context, code)
      expect((await run(ADD_PAGE, ['sales/invoices'], backend)).text).toBe(refused)
      expect((await run(ADD_REGION, ['sales/orders/order-lines'], backend)).text).toBe(refused)
      expect((await run(ADD_ACTION, ['sales/orders/place-order', '--calls', 'order.place'], backend)).text).toBe(refused)
      expect(await Bun.file(join(backend, PAGES, 'invoices/invoices.page.tsx')).exists()).toBe(false)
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
