import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
import { z }                  from 'zod'
// --------------------------------------------------------
import { MemoryDatabase }     from '../../../adapters/database/memory/memory-database/memory-database'
import { DomainEventEmitter } from '../../../domain/events/domain-event-emitter/domain-event-emitter'
import { DomainEvent }        from '../../../domain/events/event/domain-event'
import { Module }             from '../../../domain/module/module/module'
import { Task }               from '../../../domain/module/task/task'
import { Worker }             from '../../../domain/module/worker/worker'
import { MemoryCluster }      from '../../cluster/memory-cluster/memory-cluster'
import { Platform }           from '../../platform/platform/platform'
import { ContextBase }        from '../context-base/context-base'
import { BoundedContext }     from './bounded-context'

const platform = new Platform({ cluster: new MemoryCluster() })

class Shop extends BoundedContext {
  constructor(base: ContextBase) {
    super('shop', base)
  }
}

describe('BoundedContext', () => {
  test('starts its worker and its schedules, and stops both before closing its database', async () => {
    const log: string[] = []
    const database = new MemoryDatabase()
    database.close = async () => void log.push('database closed')
    const base = new ContextBase({ name: 'shop', platform, database })
    base.worker.start = () => void log.push('worker started')
    base.worker.stop = async () => {
      await Bun.sleep(5)
      log.push('worker stopped')
    }
    base.schedules.start = () => void log.push('schedules started')
    base.schedules.stop = async () => void log.push('schedules stopped')
    const shop = new Shop(base)

    shop.start()
    await shop.stop()

    expect(log).toEqual(['worker started', 'schedules started', 'schedules stopped', 'worker stopped', 'database closed'])
  })

  test('refuses a module of another context, and one under another name', () => {
    class Of_Module extends Module {}
    class Of_Context extends BoundedContext {
      constructor(base: ContextBase, modules: Record<string, Module>) {
        super('shop', base, modules)
      }
    }
    const base = new ContextBase({ name: 'shop', platform, database: new MemoryDatabase() })
    const billing = new ContextBase({ name: 'billing', platform, database: new MemoryDatabase() })
    const order = new Of_Module('order', base)

    expect(() => new Of_Context(base, { order })).not.toThrow()
    expect(() => new Of_Context(base, { invoice: new Of_Module('invoice', billing) })).toThrow('The context shop: invoice is a module of the context billing: a context holds only its own modules')
    expect(() => new Of_Context(base, { sale: order })).toThrow('The context shop: order is given as sale: each module goes under its own name, order')
  })

  test('runs the workers and tasks its modules hold in their fields: each worker with what its module was given', async () => {
    const base = new ContextBase({ name: 'shop', platform, database: new MemoryDatabase() })
    const CustomerSchema = z.object({ id: z.string() })
    class Customer_Created extends DomainEvent<typeof CustomerSchema> {
      static readonly eventName = 'customer.created'
      static readonly schema = CustomerSchema
    }
    const customers = { created: new DomainEventEmitter(base.bus, Customer_Created) }
    type Order_Deps = { customer: { events: typeof customers } }
    class Order_Welcome_On_Customer_Created extends Worker<Order_Module, Order_Deps> {
      event(deps: Order_Deps) {
        return deps.customer.events.created
      }
      run(orders: Order_Module, customer: { id: string }) {
        return orders.welcome(customer.id)
      }
    }
    class Order_Purge_Task extends Task<Order_Module> {
      readonly cron = '0 3 * * *'
      run(orders: Order_Module) {
        return orders.purge()
      }
    }
    class Order_Module extends Module {
      readonly welcomeOnCustomerCreated = new Order_Welcome_On_Customer_Created()
      readonly purgeTask = new Order_Purge_Task()
      readonly done: string[] = []
      constructor(deps: Order_Deps) {
        super('order', base, deps)
      }
      async welcome(id: string): Promise<void> {
        this.done.push(`welcome ${id}`)
      }
      async purge(): Promise<void> {
        this.done.push('purge')
      }
    }
    class Order_Context extends BoundedContext {
      constructor(modules: Record<string, Module>) {
        super('shop', base, modules)
      }
    }
    const order = new Order_Module({ customer: { events: customers } })

    new Order_Context({ order })

    expect(order.ticks).toHaveProperty('purge')
    const queues = base.useCaseRunner.registry.subscriptions.map(each => each.queue)
    expect(queues).toEqual(expect.arrayContaining(['order.welcome_on_customer.created', 'order.purge_on_order.purge']))
  })
})
