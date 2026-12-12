import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { join }           from 'node:path'
// --------------------------------------------------------
import { runCommand }     from '../../run/run-command/run-command'
import { checkGenerated } from '../../testing/check-generated/check-generated'
import { ORDER_MODULE }   from '../../testing/module-project/module-project'
import { moduleProject }  from '../../testing/module-project/module-project'
import { ADD_CONTEXT }    from '../add-context/add-context'
import { ADD_DEPS }       from '../add-deps/add-deps'
import { ADD_MODULE }     from '../add-module/add-module'
import { ADD_TASK }       from '../add-task/add-task'
import { ADD_USE_CASE }   from '../add-use-case/add-use-case'
import type { Command }   from '../command'
import { PUBLISH }        from '../publish/publish'
import { ADD_WORKER }     from './add-worker'

const run = (command: Command, args: string[], cwd: string) => runCommand(command, args, { cwd, ask: null })

const read = (backend: string, file: string) => Bun.file(join(backend, ORDER_MODULE, file)).text()

describe('newt add worker', () => {
  test('refuses its own events, which are for other modules: what its save should also do is a flow it defers', async () => {
    const backend = await moduleProject()
    await run(ADD_USE_CASE, ['sales/order', 'mark-paid'], backend)
    const own = "order's own events are for other modules, and order never runs on them: what a save of order should also do, it defers in that save as a flow, "
      + 'persist(entity, { defer: [this.flow(this.<flow>, input)] }), with a private @Flow() method whose steps call use cases'
    expect((await run(ADD_WORKER, ['sales/order', 'mark-paid', '--on', 'created'], backend)).text).toBe(own)
    expect((await run(ADD_WORKER, ['sales/order', 'mark-paid', '--on', 'order/created'], backend)).text).toBe(own)
    expect(await Bun.file(join(backend, ORDER_MODULE, 'workers')).exists()).toBe(false)
  })

  test('a worker of its own, each one added once to the initialize, run again or not', async () => {
    const backend = await moduleProject()
    await run(ADD_MODULE, ['sales/customer'], backend)
    await run(ADD_DEPS, ['sales/order', 'customer'], backend)
    await run(ADD_TASK, ['sales/order', 'purge', '--cron', '0 3 * * *'], backend)
    await run(ADD_TASK, ['sales/order', 'archive', '--cron', '0 4 * * *'], backend)
    await run(ADD_WORKER, ['sales/order', 'purge', '--on', 'customer/created'], backend)
    await run(ADD_WORKER, ['sales/order', 'archive', '--on', 'customer/created'], backend)
    const again = JSON.parse((await run(ADD_WORKER, ['sales/order', 'archive', '--on', 'customer/created', '--json'], backend)).text) as { files: { status: string }[] }
    expect(again.files.filter(file => file.status !== 'skipped')).toEqual([])
    const module = await read(backend, 'order.module.ts')
    expect(module.match(/readonly archiveOnCustomerCreated = new Order_Archive_On_Customer_Created\(\)/g)).toHaveLength(1)
    expect(module).toContain('  readonly purgeOnCustomerCreated = new Order_Purge_On_Customer_Created()')
    expect(await read(backend, 'workers/order.archive.on.customer.created.ts')).toContain('export class Order_Archive_On_Customer_Created extends Worker<Order_Module, Order_Deps> {\n\n  event(deps: Order_Deps) {\n    return deps.customer.events.created\n  }\n\n  run(orders: Order_Module) {\n    return orders.archive()\n  }\n\n}')
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('refuses a use case the module has not, or an event the other has not', async () => {
    const backend = await moduleProject()
    await run(ADD_MODULE, ['sales/customer'], backend)
    await run(ADD_DEPS, ['sales/order', 'customer'], backend)
    expect((await run(ADD_WORKER, ['sales/order', 'notify', '--on', 'customer/created'], backend)).text).toBe('Order_Module has no use case notify: add it with newt add use-case sales/order notify')
    await run(ADD_USE_CASE, ['sales/order', 'notify'], backend)
    expect((await run(ADD_WORKER, ['sales/order', 'notify', '--on', 'customer/paid'], backend)).text).toBe('customer has no event paid')
  })

  test("a use case whose input picks the other module's id is given it from the event", async () => {
    const backend = await moduleProject()
    await run(ADD_MODULE, ['sales/customer'], backend)
    await run(ADD_DEPS, ['sales/order', 'customer'], backend)
    await run(ADD_USE_CASE, ['sales/order', 'close-all'], backend)
    const contract = join(backend, ORDER_MODULE, 'order.contract.ts')
    await Bun.write(contract, (await Bun.file(contract).text()).replace('id: OrderFields.shape.id,\n})\nexport type OrderCloseAllInput', 'customerId: OrderFields.shape.customerId,\n})\nexport type OrderCloseAllInput'))
    const result = await run(ADD_WORKER, ['sales/order', 'close-all', '--on', 'customer/created'], backend)
    const worker = await read(backend, 'workers/order.close-all.on.customer.created.ts')
    expect(worker).toContain("import type { Customer_Created } from '../../customer'")
    expect(worker).toContain("  run(orders: Order_Module, created: Customer_Created['data']) {\n    return orders.closeAll({ customerId: created.id.value })\n  }")
    expect(await Bun.file(join(backend, ORDER_MODULE, '../customer/index.ts')).text()).toMatch(/export type \{ Customer_Created \} +from '\.\/events\/customer-created'/)
    expect(result.text).not.toContain('is given the id')
  })

  test("a use case that runs on an event of other modules of its context, given to its workers, whose lint, types and tests pass", async () => {
    const backend = await moduleProject()
    await run(ADD_MODULE, ['sales/customer'], backend)
    await run(ADD_MODULE, ['sales/invoice'], backend)
    await run(ADD_TASK, ['sales/order', 'purge', '--cron', '0 3 * * *'], backend)
    await run(ADD_DEPS, ['sales/order', 'customer'], backend)
    await run(ADD_DEPS, ['sales/order', 'invoice'], backend)
    expect((await run(ADD_WORKER, ['sales/order', 'purge', '--on', 'customer/created'], backend)).code).toBe(0)
    await run(ADD_WORKER, ['sales/order', 'purge', '--on', 'invoice/created'], backend)
    expect(await read(backend, 'order.module.ts')).toContain('  readonly purgeOnCustomerCreated = new Order_Purge_On_Customer_Created()\n  readonly purgeOnInvoiceCreated = new Order_Purge_On_Invoice_Created()\n  readonly events')
    const test = await read(backend, 'order.module.test.ts')
    expect(test).toContain("  await composed['customer'].create({ name: 'First' })")
    expect(test).toContain("const queue = 'order.purge_on_customer.created'")
    expect(test).toContain("const queue = 'order.purge_on_invoice.created'")
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('on an event of a module another context publishes, a use case that takes an input is given its id, and newt says so', async () => {
    const backend = await moduleProject()
    await run(ADD_CONTEXT, ['auth'], backend)
    await run(ADD_MODULE, ['auth/user'], backend)
    await run(ADD_USE_CASE, ['sales/order', 'welcome'], backend)
    expect((await run(ADD_WORKER, ['sales/order', 'welcome', '--on', 'auth/user/created'], backend)).text).toBe('order does not use auth: let it with newt add deps sales/order auth')
    await run(ADD_DEPS, ['sales/order', 'auth'], backend)
    expect((await run(ADD_WORKER, ['sales/order', 'welcome', '--on', 'auth/user/created'], backend)).text).toBe('auth does not publish user: publish it with newt publish auth/user')
    await run(PUBLISH, ['auth/user'], backend)
    const output = await run(ADD_WORKER, ['sales/order', 'welcome', '--on', 'auth/user/created'], backend)
    expect(output.text).toContain("welcome is given the id of user's entity as its id: change what it takes from created, in workers/order.welcome.on.auth.user.created.ts")
    const worker = await read(backend, 'workers/order.welcome.on.auth.user.created.ts')
    expect(worker).toContain('export class Order_Welcome_On_Auth_User_Created extends Worker<Order_Module, Order_Deps> {')
    expect(worker).toContain("import type { User_Created } from '../../../../auth/modules/user'")
    expect(worker).toContain('    return deps.auth.user.events.created\n')
    expect(worker).toContain('    return orders.welcome({ id: created.id.value })\n')
    expect((await run(ADD_WORKER, ['sales/order', 'welcome', '--on', 'auth/user/paid'], backend)).text).toBe('user has no event paid')
    expect((await run(ADD_WORKER, ['sales/order', 'welcome', '--on', 'payment/created'], backend)).text).toStartWith('sales has no module payment')
    expect(await checkGenerated(backend)).toEqual([])
  }, 60_000)
})
