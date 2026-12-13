import { afterEach }        from 'bun:test'
import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
// --------------------------------------------------------
import { MemoryDatabase }   from '../../../adapters/database/memory/memory-database/memory-database'
import type { EventRecord } from '../../../domain/events/event/event-record'
import { MemoryCluster }    from '../../cluster/memory-cluster/memory-cluster'
import { ConsoleEmail }     from '../../email/console-email/console-email'
import { MemoryEmail }      from '../../email/memory-email/memory-email'
import { log }              from '../../platform/log/log'
import { unscopedLogs }     from '../../platform/log/log'
import type { TestContext } from './test-context'
import { sentEmails }       from './test-context'
import { testContext }      from './test-context'

const created: EventRecord = { name: 'user.created', payload: { id: 'u1' }, occurredAt: '' }

let shop: TestContext

afterEach(() => shop.close())

describe('testContext', () => {
  test('a context of the adapters it is given, on a clock that stands still', () => {
    const database = new MemoryDatabase()
    shop = testContext({ name: 'shop', database, cluster: new MemoryCluster(), at: '2026-03-01T09:00:00.000Z' })

    expect([shop.base.name, shop.base.database]).toEqual(['shop', database])
    expect(shop.base.clock).toBe(shop.clock)
    expect(shop.clock.now().toISOString()).toBe('2026-03-01T09:00:00.000Z')
  })

  test('settle runs every job its events left, and what they publish in turn', async () => {
    shop = testContext({ name: 'shop', database: new MemoryDatabase(), cluster: new MemoryCluster() })
    const ran: string[] = []
    shop.base.bus.subscribe('user.created', async () => {
      ran.push('welcome')
      await shop.base.bus.publish({ name: 'mail.sent', payload: {}, occurredAt: '' } as EventRecord)
    }, { strategy: 'handler', queue: 'mailer.sendWelcome_on_user.created' })
    shop.base.bus.subscribe('mail.sent', () => void ran.push('counted'), { strategy: 'handler', queue: 'counter.count_on_mail.sent' })

    await shop.base.bus.publish(created)
    await shop.settle()

    expect(ran).toEqual(['welcome', 'counted'])
  })

  test('sends no email: it keeps them, for the test to read', async () => {
    shop = testContext({ name: 'shop', database: new MemoryDatabase(), cluster: new MemoryCluster() })

    await shop.base.email.send({ to: 'ana@example.com', subject: 'Welcome', text: 'Hello' })

    expect(shop.email.sent).toMatchObject([{ to: 'ana@example.com', subject: 'Welcome' }])
  })

  test('keeps its logs to itself, for the test to read', async () => {
    const outside: string[] = []
    const before = unscopedLogs.logger
    unscopedLogs.useLogger({ write: line => void outside.push(line.message) })
    try {
      shop = testContext({ name: 'shop', database: new MemoryDatabase(), cluster: new MemoryCluster() })
      shop.base.bus.subscribe('user.created', () => log.info('as a job'), { strategy: 'handler', queue: 'mailer.sendWelcome_on_user.created' })

      await shop.base.bus.publish(created)
      await shop.settle()

      expect(shop.logs.said('info')).toContain('as a job')
      expect(outside).toEqual([])
    } finally {
      unscopedLogs.useLogger(before)
    }
  })

  test('close stops its worker and its schedules, then closes its database', async () => {
    const database = new MemoryDatabase()
    const order: string[] = []
    const closeDatabase = database.close.bind(database)
    database.close = async () => {
      order.push('database closed')
      await closeDatabase()
    }
    const own = testContext({ name: 'shop', database, cluster: new MemoryCluster() })
    const { worker, schedules } = own.base
    const stopWorker = worker.stop.bind(worker)
    worker.stop = async (...args) => {
      await stopWorker(...args)
      order.push('worker stopped')
    }
    const stopSchedules = schedules.stop.bind(schedules)
    schedules.stop = async () => {
      await stopSchedules()
      order.push('schedules stopped')
    }
    shop = testContext({ name: 'other', database: new MemoryDatabase(), cluster: new MemoryCluster() })
    schedules.define('report.daily', '* * * * *')
    worker.start()
    schedules.start()

    await own.close()

    expect([order.slice(0, 2).sort(), order[2]]).toEqual([['schedules stopped', 'worker stopped'], 'database closed'])
  })
})

describe('sentEmails', () => {
  test('are those a context keeps in memory', async () => {
    const email = new MemoryEmail()
    await email.send({ to: 'ana@example.com', subject: 'Hi', text: 'Hello' })

    expect(sentEmails({ name: 'shop', email })).toMatchObject([{ to: 'ana@example.com', subject: 'Hi' }])
  })

  test('are not known of a context that sends them', () => {
    expect(() => sentEmails({ name: 'shop', email: new ConsoleEmail() })).toThrow("The context 'shop' does not keep its emails in memory")
  })
})
