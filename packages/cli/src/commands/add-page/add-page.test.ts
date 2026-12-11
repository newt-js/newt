import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
import { join }          from 'node:path'
// --------------------------------------------------------
import { runCommand }    from '../../run/run-command/run-command'
import { moduleProject } from '../../testing/module-project/module-project'
import { ADD_ACTION }    from '../add-action/add-action'
import { ADD_REGION }    from '../add-region/add-region'
import { ADD_PAGE }      from './add-page'

const PAGES = 'src/contexts/sales/pages'

/** A backend whose context sales has pages, and a module order with a use case that takes its schema's DTO. */
async function withPages(): Promise<string> {
  const backend = await moduleProject()
  await Bun.write(join(backend, PAGES, 'layout.tsx'), 'export default () => null\n')
  const module = join(backend, 'src/contexts/sales/modules/order')
  await Bun.write(join(module, 'order.schema.ts'), `${await Bun.file(join(module, 'order.schema.ts')).text()}\nexport const OrderPlaceSchema = OrderSchema\n`)
  const code = await Bun.file(join(module, 'order.module.ts')).text()
  await Bun.write(join(module, 'order.module.ts'), code.replace(/\n}\s*$/, '\n\n  async place(input: OrderPlaceDTO): Promise<void> {}\n\n  async note(text: string): Promise<void> {}\n}\n'))
  return backend
}

const run = (command: Parameters<typeof runCommand>[0], args: string[], cwd: string) => runCommand(command, args, { cwd, ask: null })
const read = (backend: string, file: string) => Bun.file(join(backend, PAGES, file)).text()

describe('newt add page, region and action', () => {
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
    expect(placed).toContain('import { OrderPlaceSchema }  from \'../../../modules/order/order.schema\'')
    expect(placed).toContain('export const placeOrder = action(\n  OrderPlaceSchema,\n  (input, { modules: { order } }: ActionProps<{ order: Order_Module }>) => order.place(input),\n)')
    // A use case whose input has no schema of the module's: its schema is the action's to write, as its next step says.
    const noted = await run(ADD_ACTION, ['sales/orders/[id]', 'note-again', '--calls', 'order.note'], backend)
    expect(noted.text).toContain('its schema: the input of Order_Module.note')
    expect(await read(backend, 'orders/[id]/note-order.action.ts')).toContain('  z.object({}),')
  })

  test('says what is wrong: no pages, a folder that is not one, a module or a use case that is not there', async () => {
    const plain = await moduleProject()
    expect((await run(ADD_PAGE, ['sales/orders'], plain)).text).toStartWith('The context sales has no pages')
    const backend = await withPages()
    expect((await run(ADD_PAGE, ['shop/orders'], backend)).text).toBe('The backend has no context shop: add it with newt add context shop')
    expect((await run(ADD_PAGE, ['sales/Orders'], backend)).text).toStartWith('\'Orders\' cannot be a folder of pages')
    expect((await run(ADD_REGION, ['sales/orders', 'OrderLines'], backend)).text).toStartWith('\'OrderLines\' cannot name a region')
    expect((await run(ADD_ACTION, ['sales/orders', 'pay'], backend)).text).toStartWith('newt add action needs --calls <module>.<useCase>')
    expect((await run(ADD_ACTION, ['sales/orders', 'pay', '--calls', 'invoice.pay'], backend)).text).toBe('The context has no module invoice: order')
    expect((await run(ADD_ACTION, ['sales/orders', 'pay', '--calls', 'order.pay'], backend)).text).toBe('Order_Module has no use case pay: add it with newt add use-case')
  })
})
