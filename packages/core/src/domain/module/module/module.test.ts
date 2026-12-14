import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
import { z }                  from 'zod'
// --------------------------------------------------------
import { DomainEventEmitter } from '../../events/domain-event-emitter/domain-event-emitter'
import type { EventBus }      from '../../events/event-bus'
import type { EventHandler }  from '../../events/event-bus'
import type { Subscription }  from '../../events/event-bus'
import { DomainEvent }        from '../../events/event/domain-event'
import { UseCaseRunner }      from '../../use-case/use-case-runner/use-case-runner'
import { Task }               from '../task/task'
import { Worker }             from '../worker/worker'
import { MODULE_BRAND }       from './module'
import { Module }             from './module'
import { isModule }           from './module'

const PlacedSchema = z.object({ id: z.string(), total: z.number() })

class Placed extends DomainEvent<typeof PlacedSchema> {
  static readonly eventName = 'order.placed'
  static readonly schema = PlacedSchema
}

class Orders extends Module {
  readonly calls: unknown[][] = []
  constructor() {
    super('order', { useCaseRunner: new UseCaseRunner(), bus: recordingBus().bus })
  }

  async fulfil(id: string, eventId: string): Promise<void> {
    this.calls.push(['fulfil', id, eventId])
  }

  async purge(): Promise<void> {
    this.calls.push(['purge'])
  }
}

function recordingBus() {
  const subscriptions: { pattern: string, handler: EventHandler, options?: Subscription | undefined }[] = []
  const bus: EventBus = {
    publish: () => {},
    subscribe: (pattern, handler, options) => {
      subscriptions.push({ pattern, handler, ...(options ? { options } : {}) })
      return () => {}
    },
  }
  return { bus, subscriptions }
}

describe('on', () => {
  test('subscribes a handler on the queue its module, use case and event say, and calls the use case with what args make', async () => {
    const { bus, subscriptions } = recordingBus()
    const placed = new DomainEventEmitter(bus, Placed)
    const orders = new Orders()

    orders.on(placed, 'fulfil', (order, { id }) => [order.id, id])

    expect(subscriptions.map(({ pattern, options }) => ({ pattern, options }))).toEqual([
      { pattern: 'order.placed', options: { strategy: 'handler', queue: 'order.fulfil_on_order.placed' } },
    ])
    await subscriptions[0]!.handler({ id: 'e1', name: 'order.placed', payload: { id: 'o1', total: 5 }, occurredAt: '', actor: null })
    expect(orders.calls).toEqual([['fulfil', 'o1', 'e1']])
  })

  test('a module subscribes on the queue <module>.<use case>_on_<event>', () => {
    const { bus, subscriptions } = recordingBus()
    const placed = new DomainEventEmitter(bus, Placed)
    class Invoices extends Module {
      constructor() {
        super('invoice', { useCaseRunner: new UseCaseRunner(), bus })
      }

      async open(): Promise<void> {}
    }

    new Invoices().on(placed, 'open')

    expect(subscriptions.map(({ options }) => options)).toEqual([{ strategy: 'handler', queue: 'invoice.open_on_order.placed' }])
  })

  test('a use case that takes nothing needs no args', async () => {
    const { bus, subscriptions } = recordingBus()
    const placed = new DomainEventEmitter(bus, Placed)
    const orders = new Orders()

    orders.on(placed, 'purge')
    await subscriptions[0]!.handler({ id: 'e1', name: 'order.placed', payload: { id: 'o1', total: 5 }, occurredAt: '', actor: null })

    expect(orders.calls).toEqual([['purge']])
  })

  test('passes attempts and when on, and keeps a queue said by hand', () => {
    const { bus, subscriptions } = recordingBus()
    const placed = new DomainEventEmitter(bus, Placed)
    const orders = new Orders()
    const when = (order: { total: number }) => order.total > 0

    orders.on(placed, 'fulfil', (order, { id }) => [order.id, id], { attempts: 10, when, queue: 'order.fulfilPlaced_on_order.placed' })

    const { when: seen, ...options } = subscriptions[0]!.options!
    expect(options).toEqual({ strategy: 'handler', queue: 'order.fulfilPlaced_on_order.placed', attempts: 10 })
    expect([seen?.({ id: 'o1', total: 5 }), seen?.({ id: 'o2', total: 0 })]).toEqual([true, false])
  })

  test("a queue said by hand is still the module's", () => {
    const placed = new DomainEventEmitter(recordingBus().bus, Placed)

    expect(() => new Orders().on(placed, 'fulfil', (order, { id }) => [order.id, id], { queue: 'invoice.fulfil_on_order.placed' })).toThrow("order.on(order.placed, 'fulfil'): a queue said by hand is still order's, 'order.<use case>_on_order.placed', not 'invoice.fulfil_on_order.placed': leave queue out, and on names it")
  })

  test('a queue said by hand still ends with its event', () => {
    const placed = new DomainEventEmitter(recordingBus().bus, Placed)

    expect(() => new Orders().on(placed, 'purge', undefined, { queue: 'order.purge_on_order.shipped' })).toThrow("A handler's queue is '<module>.<use case>_on_order.placed'")
  })
})

describe('addWorker', () => {
  type Deps = { placed: DomainEventEmitter<typeof Placed> }

  class Order_Fulfil_On_Order_Placed extends Worker<Orders, Deps> {
    event(deps: Deps) {
      return deps.placed
    }
    run(orders: Orders, order: { id: string, total: number }, { id }: { id: string }) {
      return orders.fulfil(order.id, id)
    }
  }

  test('subscribes the worker on the queue its class names, and runs it with what the event carries', async () => {
    const { bus, subscriptions } = recordingBus()
    const placed = new DomainEventEmitter(bus, Placed)
    const orders = new Orders()

    orders.addWorker(new Order_Fulfil_On_Order_Placed(), { placed })

    expect(subscriptions.map(({ pattern, options }) => ({ pattern, options }))).toEqual([
      { pattern: 'order.placed', options: { strategy: 'handler', queue: 'order.fulfil_on_order.placed' } },
    ])
    await subscriptions[0]!.handler({ id: 'e1', name: 'order.placed', payload: { id: 'o1', total: 5 }, occurredAt: '', actor: null })
    expect(orders.calls).toEqual([['fulfil', 'o1', 'e1']])
  })

  test('passes its attempts and when on', () => {
    const { bus, subscriptions } = recordingBus()
    const placed = new DomainEventEmitter(bus, Placed)
    class Order_Fulfil_On_Order_Paid extends Order_Fulfil_On_Order_Placed {
      override readonly attempts = 10
      override when(order: { total: number }) {
        return order.total > 0
      }
    }

    new Orders().addWorker(new Order_Fulfil_On_Order_Paid(), { placed })

    const { options } = subscriptions[0]!
    expect(options).toMatchObject({ strategy: 'handler', queue: 'order.fulfil_on_order.placed', attempts: 10 })
    expect(options?.when?.({ id: 'o1', total: 0 })).toBe(false)
  })

  test("refuses a worker whose class does not say its module, its use case and its event", () => {
    const placed = new DomainEventEmitter(recordingBus().bus, Placed)
    class Invoice_Open_On_Order_Placed extends Order_Fulfil_On_Order_Placed {}
    class FulfilPlaced extends Order_Fulfil_On_Order_Placed {}

    expect(() => new Orders().addWorker(new Invoice_Open_On_Order_Placed(), { placed })).toThrow("A worker of order is named Order_<UseCase>_On_<Module>_<Event>, as Order_Archive_On_Workspace_Archived: 'Invoice_Open_On_Order_Placed' is not")
    expect(() => new Orders().addWorker(new FulfilPlaced(), { placed })).toThrow("'FulfilPlaced' is not")
  })
})

describe('addTask', () => {
  class Order_Purge_Task extends Task<Orders> {
    readonly cron = '0 3 * * *'
    run(orders: Orders) {
      return orders.purge()
    }
  }

  test('schedules the task as its class names it, and runs it on each tick', async () => {
    const { bus, subscriptions } = recordingBus()
    const defined: string[] = []
    const schedules = {
      define: (name: string, cron: string) => {
        defined.push(`${name} ${cron}`)
        const TickSchema = z.object({ dueAt: z.string() })
        class Tick extends DomainEvent<typeof TickSchema> {
          static readonly eventName = name
          static readonly schema = TickSchema
        }
        return new DomainEventEmitter(bus, Tick)
      },
    }
    const orders = new Orders()

    orders.addTask(new Order_Purge_Task(), schedules)

    expect(defined).toEqual(['order.purge 0 3 * * *'])
    expect(subscriptions.map(({ pattern, options }) => ({ pattern, options }))).toEqual([
      { pattern: 'order.purge', options: { strategy: 'handler', queue: 'order.purge_on_order.purge' } },
    ])
    await subscriptions[0]!.handler({ id: 'e1', name: 'order.purge', payload: { dueAt: '' }, occurredAt: '', actor: null })
    expect(orders.calls).toEqual([['purge']])
  })

  test('refuses a task whose class does not say its module and its use case', () => {
    class Purge extends Order_Purge_Task {}

    expect(() => new Orders().addTask(new Purge(), { define: () => { throw new Error('not defined') } })).toThrow("A task of order is named Order_<UseCase>_Task, as Order_PurgeArchived_Task: 'Purge' is not")
  })
})

describe('a module', () => {
  test('registers itself in its context, with what it was given', () => {
    const runner = new UseCaseRunner({ context: 'shop' })
    class Stock extends Module {
      constructor() {
        super('stock', { useCaseRunner: runner, bus: recordingBus().bus }, { warehouse: 'main' })
      }
    }
    const stock = new Stock()

    expect(runner.registry.registeredModules).toEqual([expect.objectContaining({ instance: stock, className: 'Stock', deps: { warehouse: 'main' } })])
  })

  test('is named with one word in camelCase, and refuses any other name', () => {
    class Named extends Module {
      constructor(name: string) {
        super(name, { useCaseRunner: new UseCaseRunner(), bus: recordingBus().bus })
      }
    }

    expect(new Named('emailTemplate').name).toBe('emailTemplate')
    for (const name of ['shop.order', 'Order', 'shop[order]', 'order-line', 'newtOutbox']) {
      expect(() => new Named(name)).toThrow(`A module is named with one word in camelCase, as 'oauthSigningKey': '${name}' is not`)
    }
  })

  test('says what to write instead of a name that is not one word in camelCase, when it can tell', () => {
    class Named extends Module {
      constructor(name: string) {
        super(name, { useCaseRunner: new UseCaseRunner(), bus: recordingBus().bus })
      }
    }

    expect(new Named('newt').name).toBe('newt')
    expect(new Named('newtban').name).toBe('newtban')
    for (const [name, says] of [
      ['order-line', ": write 'orderLine'"],
      ['order_line', ": write 'orderLine'"],
      ['OrderLine', ": write 'orderLine'"],
      ['sales[order]', ": write 'salesOrder'"],
      ['sales.order', ": write 'salesOrder'"],
      ['newtOutbox', ": newt… names newt's own tables"],
      ['1a', ''],
    ]) {
      expect(() => new Named(name!)).toThrow(new Error(`A module is named with one word in camelCase, as 'oauthSigningKey': '${name}' is not${says}`))
    }
  })

  test('carries the brand of a module', () => {
    expect(isModule(new Orders())).toBe(true)
  })
})

describe('isModule', () => {
  test('sees the brand, whichever copy of the framework made it', () => {
    expect(isModule({ name: 'order', [MODULE_BRAND]: true })).toBe(true)
    expect(isModule({ name: 'order', [Symbol.for('@newt-js/core/module')]: true })).toBe(true)
  })

  test('is false for anything without it', () => {
    expect(isModule({ name: 'order' })).toBe(false)
    expect(isModule(null)).toBe(false)
  })
})
