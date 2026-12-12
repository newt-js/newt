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
import { ADD_ROUTE }      from './add-route'

const run = (command: Command, args: string[], cwd: string) => runCommand(command, args, { cwd, ask: null })

const read = (backend: string, file: string) => Bun.file(join(backend, ORDER_MODULE, file)).text()

describe('newt add route', () => {
  test('a route that calls a use case with the id of its path, which a test calls, and whose lint, types and tests pass', async () => {
    const backend = await moduleProject()
    await run(ADD_USE_CASE, ['sales/order', 'mark-paid'], backend)
    expect((await run(ADD_ROUTE, ['sales/order', 'mark-paid'], backend)).code).toBe(0)
    expect(await read(backend, 'order.routes.ts')).toContain("  router.post('/orders/:id/mark-paid', async request => {\n    return Response.json(await orders.markPaid({ id: request.params.id }))\n  })")
    expect(await read(backend, 'order.module.test.ts')).toContain("test('POST /orders/:id/mark-paid calls markPaid'")
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test("a path under another module's thing hangs from that module's group, once it is used, and its lint, types and tests pass", async () => {
    const backend = await moduleProject()
    await run(ADD_MODULE, ['sales/customer'], backend)
    await run(ADD_USE_CASE, ['sales/order', 'mark-paid'], backend)
    const path = ['--path', '/customers/:customerId/orders/:id/mark-paid']
    expect((await run(ADD_ROUTE, ['sales/order', 'mark-paid', ...path], backend)).text).toBe("'/customers/:customerId/orders/:id/mark-paid' is under customer, and order does not use it: let it with newt add deps sales/order customer, and newt hangs the route from its group")
    expect((await run(ADD_ROUTE, ['sales/order', 'mark-paid', '--path', '/customers/:customerId'], backend)).text).toBe("'/customers/:customerId' is customer's own path: give the route a path under it, as /customers/:customerId/orders")
    await run(ADD_DEPS, ['sales/order', 'customer'], backend)
    const result = await run(ADD_ROUTE, ['sales/order', 'mark-paid', ...path], backend)
    expect(await read(backend, 'order.routes.ts')).toContain("  deps.customer.routes.one.post('/orders/:id/mark-paid', async request => {\n    return Response.json(await orders.markPaid({ id: request.params.id }))\n")
    expect(result.text).toContain('POST /customers/:customerId/orders/:id/mark-paid is under customer, so newt wrote no test for it')
    expect(result.text).not.toContain(':customerId of')
    await run(ADD_ROUTE, ['sales/order', 'mark-paid'], backend)
    expect(await read(backend, 'order.routes.ts')).toContain("  router.post('/orders/:id/mark-paid', async request => {")
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('in a context named as its module\'s plural, its paths start with that plural, and its lint, types and tests pass', async () => {
    const backend = await moduleProject()
    await run(ADD_CONTEXT, ['tasks'], backend)
    await run(ADD_MODULE, ['tasks/task'], backend)
    await run(ADD_USE_CASE, ['tasks/task', 'complete'], backend)
    expect((await run(ADD_ROUTE, ['tasks/task', 'complete'], backend)).code).toBe(0)
    expect(await Bun.file(join(backend, 'src/contexts/tasks/modules/task/task.routes.ts')).text()).toContain("router.post('/tasks/:id/complete'")
    expect(await checkGenerated(backend)).toEqual([])
  }, 60_000)

  test('a use case that takes the id itself, as get does, is given the id of its path, and its lint, types and tests pass', async () => {
    const backend = await moduleProject()
    expect((await run(ADD_ROUTE, ['sales/order', 'get', '--method', 'get', '--path', '/orders/:id/again'], backend)).code).toBe(0)
    expect(await read(backend, 'order.routes.ts')).toContain("  router.get('/orders/:id/again', async request => {\n    return Response.json(await orders.get(request.params.id))\n  })")
    expect(await read(backend, 'order.module.test.ts')).toContain('expect(called).toHaveBeenCalledWith(created.id)')
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('its tests fail when the route calls another use case, or is public', async () => {
    const backend = await moduleProject()
    await run(ADD_USE_CASE, ['sales/order', 'mark-paid'], backend)
    await run(ADD_ROUTE, ['sales/order', 'mark-paid'], backend)
    const routes = join(backend, ORDER_MODULE, 'order.routes.ts')
    const written = await Bun.file(routes).text()
    await Bun.write(routes, written.replace('await orders.markPaid({', 'await orders.find({'))
    expect((await checkGenerated(backend, { lint: false })).join('')).toContain('POST /orders/:id/mark-paid calls markPaid')
    await Bun.write(routes, written.replace("orders.markPaid({ id: request.params.id }))\n  })", "orders.markPaid({ id: request.params.id }))\n  }, { public: true })"))
    expect((await checkGenerated(backend, { lint: false })).join('')).toContain('POST /orders/:id/mark-paid refuses who has not signed in')
  }, 30_000)

  test('a use case that takes nothing and tells nothing answers 204', async () => {
    const backend = await moduleProject()
    await run(ADD_TASK, ['sales/order', 'purge', '--cron', '0 3 * * *'], backend)
    await run(ADD_ROUTE, ['sales/order', 'purge', '--method', 'delete', '--path', '/orders/expired'], backend)
    expect(await read(backend, 'order.routes.ts')).toContain("  router.delete('/orders/expired', async () => {\n    await orders.purge()\n    return new Response(null, { status: 204 })\n  })")
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('when its routes file is not as newt wrote it, writes no test for the route either', async () => {
    const backend = await moduleProject()
    await Bun.write(join(backend, ORDER_MODULE, 'order.routes.ts'), 'export const routes = 1\n')
    const before = await read(backend, 'order.module.test.ts')
    expect((await run(ADD_ROUTE, ['sales/order', 'create'], backend)).code).toBe(1)
    expect(await read(backend, 'order.module.test.ts')).toBe(before)
  })

  test('refuses a route registered already, a GET with a body, and a use case of two inputs', async () => {
    const backend = await moduleProject()
    expect((await run(ADD_ROUTE, ['sales/order', 'paginate', '--method', 'get', '--path', '/orders'], backend)).text).toStartWith('paginate takes 2 inputs')
    expect((await run(ADD_ROUTE, ['sales/order', 'create', '--method', 'get', '--path', '/new-orders'], backend)).text).toStartWith('create takes an input, and a GET has no body')
    await run(ADD_USE_CASE, ['sales/order', 'archive'], backend)
    expect((await run(ADD_ROUTE, ['sales/order', 'archive', '--path', '/orders'], backend)).text).toBe(`${ORDER_MODULE}/order.routes.ts has POST /orders already: give the route another --path or --method`)
  })

  test('a route registered already in other quotes, or with its param named otherwise, is the same route', async () => {
    const backend = await moduleProject()
    await run(ADD_USE_CASE, ['sales/order', 'archive'], backend)
    const routes = join(backend, ORDER_MODULE, 'order.routes.ts')
    await Bun.write(routes, (await Bun.file(routes).text()).replace("router.get('/orders/:id'", 'router.get("/orders/:orderId"'))
    expect((await run(ADD_ROUTE, ['sales/order', 'archive', '--method', 'get', '--path', '/orders/:id'], backend)).text).toBe(`${ORDER_MODULE}/order.routes.ts has GET /orders/:id already: give the route another --path or --method`)
  })

  test('run again, it is up to date', async () => {
    const backend = await moduleProject()
    await run(ADD_USE_CASE, ['sales/order', 'cancel'], backend)
    await run(ADD_ROUTE, ['sales/order', 'cancel', '--method', 'patch'], backend)
    const routes = await read(backend, 'order.routes.ts')
    const again = await run(ADD_ROUTE, ['sales/order', 'cancel', '--method', 'patch', '--json'], backend)
    expect(again.code).toBe(0)
    expect((JSON.parse(again.text) as { files: { status: string }[] }).files.every(file => file.status === 'skipped')).toBe(true)
    expect(await read(backend, 'order.routes.ts')).toBe(routes)
  })

  test('says when it writes no test for a route with a body', async () => {
    const backend = await moduleProject()
    const report = JSON.parse((await run(ADD_ROUTE, ['sales/order', 'create', '--path', '/orders/new', '--json'], backend)).text) as { warnings: string[] }
    expect(report.warnings).toEqual(['POST /orders/new takes a body, so newt wrote no test for it: write one in order.module.test.ts'])
  })

  test('a second route that answers 204 is written whole', async () => {
    const backend = await moduleProject()
    await run(ADD_TASK, ['sales/order', 'purge', '--cron', '0 3 * * *'], backend)
    await run(ADD_TASK, ['sales/order', 'reindex', '--cron', '0 4 * * *'], backend)
    await run(ADD_ROUTE, ['sales/order', 'purge', '--method', 'delete', '--path', '/orders/purge'], backend)
    await run(ADD_ROUTE, ['sales/order', 'reindex', '--path', '/orders/reindex'], backend)
    expect(await read(backend, 'order.routes.ts')).toContain("  router.post('/orders/reindex', async () => {\n    await orders.reindex()\n    return new Response(null, { status: 204 })\n  })")
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('without an id in its path, the body goes to the use case as it came', async () => {
    const backend = await moduleProject()
    await run(ADD_USE_CASE, ['sales/order', 'mark-paid'], backend)
    await run(ADD_ROUTE, ['sales/order', 'mark-paid', '--path', '/orders/paid'], backend)
    expect(await read(backend, 'order.routes.ts')).toContain("router.post('/orders/paid', async request => {\n    const body = await bodyOf(request)\n    return Response.json(await orders.markPaid(body))\n  })")
    expect(await checkGenerated(backend)).toEqual([])
  }, 30_000)

  test('refuses a use case the module has not, a method or a path that are not', async () => {
    const backend = await moduleProject()
    expect((await run(ADD_ROUTE, ['sales/order', 'mark-paid'], backend)).text).toBe('Order_Module has no use case markPaid: add it with newt add use-case sales/order mark-paid')
    expect((await run(ADD_ROUTE, ['sales/order', 'create', '--method', 'fetch'], backend)).text).toStartWith("'fetch' is not a method")
    expect((await run(ADD_ROUTE, ['sales/order', 'create', '--path', 'orders'], backend)).text).toStartWith("'orders' is not a path")
    expect((await run(ADD_ROUTE, ['sales/order', 'create', '--path', "/x'+String(1)+'"], backend)).text).toStartWith("'/x'+String(1)+'' is not a path")
  })

  test('refuses a path that repeats its context, or where its files are served', async () => {
    const backend = await moduleProject()
    expect((await run(ADD_ROUTE, ['sales/order', 'create', '--path', '/sales/orders/new'], backend)).text).toBe("'/sales/orders/new' starts with /sales, which every route of the context is under already: give --path /orders/new")
    expect((await run(ADD_ROUTE, ['sales/order', 'create', '--path', '/files/x'], backend)).text).toBe("'/files/x' is where the files of sales are served: give the route another --path")
  })

  test('refuses /api, empty segments, a last / and a param given twice', async () => {
    const backend = await moduleProject()
    const refused = async (path: string) => (await run(ADD_ROUTE, ['sales/order', 'create', '--path', path], backend)).text
    expect(await refused('/api/orders/new')).toBe("'/api/orders/new' starts with /api, which every route is under already: give --path /orders/new")
    expect(await refused('/orders//new')).toBe("'/orders//new' has an empty segment: no // and no / at the end")
    expect(await refused('/orders/')).toBe("'/orders/' has an empty segment: no // and no / at the end")
    expect(await refused('/orders/:id/:id')).toBe("'/orders/:id/:id' has :id twice: name each param once")
  })

  test('a param that only starts like :id is not the id, and says it is not used', async () => {
    const backend = await moduleProject()
    await run(ADD_USE_CASE, ['sales/order', 'mark-paid'], backend)
    const report = JSON.parse((await run(ADD_ROUTE, ['sales/order', 'mark-paid', '--path', '/orders/:idx/pay', '--json'], backend)).text) as { warnings: string[] }
    expect(report.warnings).toContain(':idx of /orders/:idx/pay is not given to markPaid: read it in order.routes.ts, request.params.idx')
    expect(await read(backend, 'order.routes.ts')).toContain("router.post('/orders/:idx/pay', async request => {\n    const body = await bodyOf(request)\n    return Response.json(await orders.markPaid(body))\n  })")
    expect(await checkGenerated(backend, { tests: false })).toEqual([])
  }, 30_000)
})
