import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
// --------------------------------------------------------
import { MemoryDatabase }   from '../../../adapters/database/memory/memory-database/memory-database'
import type { Actor }       from '../../../domain/actor/actor'
import { NoActor }          from '../../../domain/actor/actor'
import { currentActor }     from '../../../domain/actor/actor'
import { runAsActor }       from '../../../domain/actor/actor'
import { now }              from '../../../domain/clock/clock'
import type { EventRecord } from '../../../domain/events/event/event-record'
import { defineScope }      from '../../../domain/scope/scope'
import { MemoryCluster }    from '../../cluster/memory-cluster/memory-cluster'
import { linesOf }          from '../../platform/log/log'
import { Platform }         from '../../platform/platform/platform'
import { TestClock }        from '../../testing/test-clock/test-clock'
import { ContextBase }      from '../context-base/context-base'
import { eventsChannel }    from './context-bus'

const platform = new Platform({ cluster: new MemoryCluster() })

const busOf = (make: <T>(fn: () => Promise<T>) => Promise<T> = fn => fn()) => make(async () => new ContextBase({ name: 'shop', platform, database: new MemoryDatabase() }))

const event: EventRecord = { name: 'test.happened', payload: {}, occurredAt: '' }
const named = (name: string): EventRecord => ({ name, payload: name, occurredAt: '' })

const settle = () => Bun.sleep(0)

async function errorsOf(fn: () => Promise<unknown>) {
  return (await linesOf(fn, platform)).filter(line => line.level === 'error')
}

describe("a context's bus", () => {
  test("makes a handler subscription a queue of its worker, told to its registry, and forgets both", async () => {
    const base = await busOf()

    const forget = base.bus.subscribe('order.placed', () => {}, { strategy: 'handler', queue: 'mailer.send_on_order.placed', attempts: 2 })
    expect(base.useCaseRunner.registry.subscriptions).toEqual([{ event: 'order.placed', strategy: 'handler', queue: 'mailer.send_on_order.placed', attempts: 2, filtered: false }])
    expect(await base.worker.enqueue({ ...named('order.placed'), id: 'e1', actor: null })).toEqual(['mailer.send_on_order.placed'])

    forget()
    expect(base.useCaseRunner.registry.subscriptions).toEqual([])
    expect(await base.worker.enqueue({ ...named('order.placed'), id: 'e2', actor: null })).toEqual([])
  })

  test('tells a broadcast subscription to its registry, never among its worker\'s queues, and forgets it', async () => {
    const base = await busOf()

    const forget = base.bus.subscribe('order.placed', () => {}, { strategy: 'broadcast', when: () => true })

    expect(base.useCaseRunner.registry.subscriptions).toEqual([{ event: 'order.placed', strategy: 'broadcast', queue: null, attempts: null, filtered: null }])
    expect(await base.worker.enqueue({ ...named('order.placed'), id: 'e1', actor: null })).toEqual([])
    forget()
    expect(base.useCaseRunner.registry.subscriptions).toEqual([])
  })

  test('keeps any other subscription in memory, never among its worker\'s queues', async () => {
    const base = await busOf()

    base.bus.subscribe('order.placed', () => {})

    expect(base.useCaseRunner.registry.subscriptions).toEqual([{ event: 'order.placed', strategy: 'fire-and-forget', queue: null, attempts: null, filtered: null }])
    expect(await base.worker.enqueue({ ...named('order.placed'), id: 'e1', actor: null })).toEqual([])
  })
})

describe('a handler in memory', () => {
  test('does not inherit the actor of whatever published: it reacts as the system', async () => {
    const { bus } = await busOf()
    const seen: unknown[] = []
    bus.subscribe('test.happened', () => {
      try {
        seen.push(currentActor())
      } catch (error) {
        seen.push(error instanceof NoActor ? 'nobody' : error)
      }
    })

    await runAsActor({ userId: 'ana' } satisfies Actor, async () => {
      await bus.publish(event)
      await settle()
    })

    expect(seen).toEqual(['nobody'])
  })

  test('inherits no actor nor scope of whatever made the bus, as a context opened inside a request', async () => {
    const workspace = defineScope<string>('bus-workspace')
    const { bus } = await busOf(fn => runAsActor({ userId: 'ana' }, () => workspace.run('w1', fn)))
    const seen: unknown[] = []
    bus.subscribe('test.happened', () => {
      try {
        seen.push(currentActor())
      } catch (error) {
        seen.push(error instanceof NoActor ? 'nobody' : error)
      }
      seen.push(workspace.get() ?? 'no workspace')
    })

    await bus.publish(event)
    await settle()

    expect(seen).toEqual(['nobody', 'no workspace'])
  })

  test("reads the time of its context's clock, as a job does", async () => {
    const clock = new TestClock('2026-03-01T10:00:00.000Z')
    const { bus } = new ContextBase({ name: 'shop', platform, database: new MemoryDatabase(), clock })
    const seen: string[] = []
    bus.subscribe('test.happened', () => {
      seen.push(now().toISOString())
    })

    await bus.publish(event)
    await settle()

    expect(seen).toEqual(['2026-03-01T10:00:00.000Z'])
  })

  test('runs after publish returns, not during it', async () => {
    const { bus } = await busOf()
    const seen: unknown[] = []
    bus.subscribe('test.happened', () => {
      seen.push('ran')
    })

    const publishing = bus.publish(event)

    expect(seen).toEqual([])
    await publishing
  })

  test('that throws does not bring the publisher down, it only logs', async () => {
    const { bus } = await busOf()
    bus.subscribe('test.happened', () => {
      throw new Error('boom')
    })

    const logged = await errorsOf(async () => {
      await bus.publish(event)
      await settle()
    })

    expect(logged).toHaveLength(1)
  })

  test('that rejects later is logged too', async () => {
    const { bus } = await busOf()
    bus.subscribe('test.happened', async () => {
      await settle()
      throw new Error('boom')
    })

    const logged = await errorsOf(async () => {
      await bus.publish(event)
      await Bun.sleep(5)
    })

    expect(logged).toHaveLength(1)
  })

  test('hears only the events its `when` takes, by their payload', async () => {
    const { bus } = await busOf()
    const seen: unknown[] = []
    bus.subscribe('user.*', each => {
      seen.push(each.payload)
    }, { strategy: 'fire-and-forget', when: payload => payload !== 'user.deleted' })

    await bus.publish(named('user.created'))
    await bus.publish(named('user.deleted'))
    await settle()

    expect(seen).toEqual(['user.created'])
  })
})

describe('subscriptions in memory', () => {
  test('every one the event concerns runs, by name or by prefix, and no other', async () => {
    const { bus } = await busOf()
    const seen: string[] = []
    bus.subscribe('user.created', () => {
      seen.push('exact')
    })
    bus.subscribe('user.*', () => {
      seen.push('prefix')
    })
    bus.subscribe('order.*', () => {
      seen.push('other')
    })

    await bus.publish(named('user.created'))
    await settle()

    expect(seen.sort()).toEqual(['exact', 'prefix'])
  })

  test('one that throws keeps none of the others from running', async () => {
    const { bus } = await busOf()
    const seen: string[] = []
    bus.subscribe('user.created', () => {
      throw new Error('boom')
    })
    bus.subscribe('user.created', () => {
      seen.push('second')
    })

    await errorsOf(async () => {
      await bus.publish(named('user.created'))
      await settle()
    })

    expect(seen).toEqual(['second'])
  })

  test('unsubscribing ends that one only', async () => {
    const { bus } = await busOf()
    const seen: string[] = []
    const unsubscribe = bus.subscribe('user.created', () => {
      seen.push('gone')
    })
    bus.subscribe('user.created', () => {
      seen.push('stays')
    })

    unsubscribe()
    await bus.publish(named('user.created'))
    await settle()

    expect(seen).toEqual(['stays'])
  })
})

/** Two instances of the context `shop`, which share a cluster, and what its events' channel carries. */
function instances() {
  const cluster = new MemoryCluster()
  const shared = new Platform({ cluster })
  const open = (clock?: TestClock) => new ContextBase({ name: 'shop', platform: shared, database: new MemoryDatabase(), clock })
  const messages: string[] = []
  cluster.subscribe(eventsChannel('shop'), message => void messages.push(message))
  return { cluster, platform: shared, open, messages }
}

describe('a broadcast subscription', () => {
  test('runs once on every instance, the one that published too, with the event as it was told', async () => {
    const { open } = instances()
    const here = open()
    const there = open()
    const seen: unknown[] = []
    here.bus.subscribe('order.placed', each => void seen.push(['here', each]), { strategy: 'broadcast' })
    there.bus.subscribe('order.placed', each => void seen.push(['there', each]), { strategy: 'broadcast' })

    await runAsActor({ userId: 'ana' }, () => here.bus.publish({ id: 'e1', name: 'order.placed', payload: { id: 'o1', lines: [1, 2], note: null }, occurredAt: '2026-03-01T10:00:00.000Z' }))
    await settle()

    const told = { id: 'e1', name: 'order.placed', payload: { id: 'o1', lines: [1, 2], note: null }, occurredAt: '2026-03-01T10:00:00.000Z', actor: 'ana' }
    expect(seen).toEqual([['here', told], ['there', told]])
  })

  test('runs where it was published at once, and not again when that instance hears its own message', async () => {
    const { open, messages } = instances()
    const here = open()
    const seen: string[] = []
    here.bus.subscribe('order.placed', each => void seen.push(each.id), { strategy: 'broadcast' })

    await here.bus.publish({ ...named('order.placed'), id: 'e1' })
    await Bun.sleep(5)

    expect(messages).toHaveLength(1)
    expect(seen).toEqual(['e1'])
  })

  test('runs on an instance that subscribes it, though the one that published does not', async () => {
    const { open } = instances()
    const here = open()
    const there = open()
    const seen: string[] = []
    there.bus.subscribe('order.placed', each => void seen.push(each.id), { strategy: 'broadcast' })

    await here.bus.publish({ ...named('order.placed'), id: 'e1' })
    await settle()

    expect(seen).toEqual(['e1'])
  })

  test('is told each event as it was published, whatever a subscription where it was published does to it later', async () => {
    const { open } = instances()
    const here = open()
    const there = open()
    const seen: unknown[] = []
    here.bus.subscribe('order.placed', each => {
      (each.payload as { id: string }).id = 'changed'
    })
    there.bus.subscribe('order.placed', each => void seen.push(each.payload), { strategy: 'broadcast' })

    await here.bus.publish({ name: 'order.placed', payload: { id: 'o1' }, occurredAt: '' })
    await settle()

    expect(seen).toEqual([{ id: 'o1' }])
  })

  test('runs nowhere when the transaction that published rolls back', async () => {
    const { open, messages } = instances()
    const here = open()
    const there = open()
    const seen: string[] = []
    here.bus.subscribe('order.placed', () => void seen.push('here'), { strategy: 'broadcast' })
    there.bus.subscribe('order.placed', () => void seen.push('there'), { strategy: 'broadcast' })

    await here.database.run(async () => {
      await here.bus.publish(named('order.placed'))
      throw new Error('rolled back')
    }).catch(() => {})
    await settle()

    expect(messages).toEqual([])
    expect(seen).toEqual([])
  })

  test('tells the events of one commit together, whether a broadcast subscription here hears them or not', async () => {
    const { open, messages } = instances()
    const here = open()
    const seen: string[] = []
    here.bus.subscribe('order.*', each => void seen.push(each.name), { strategy: 'broadcast' })

    await here.database.run(async () => {
      await here.bus.publish(named('order.placed'))
      await here.bus.publish(named('user.created'))
      await here.bus.publish(named('order.paid'))
    })
    await settle()
    await here.bus.publish(named('order.shipped'))
    await settle()

    expect(messages.map(message => (JSON.parse(message) as { events: { name: string }[] }).events.map(each => each.name))).toEqual([['order.placed', 'user.created', 'order.paid'], ['order.shipped']])
    expect(seen).toEqual(['order.placed', 'order.paid', 'order.shipped'])
  })

  test('logs an event it cannot tell, runs it here, and tells the others of its commit', async () => {
    const { open, messages, platform: shared } = instances()
    const here = open()
    const seen: string[] = []
    here.bus.subscribe('order.*', each => void seen.push(each.name), { strategy: 'broadcast' })

    const logged = await linesOf(async () => {
      await here.database.run(async () => {
        await here.bus.publish(named('order.placed'))
        await here.bus.publish({ name: 'order.odd', payload: { big: 1n } as never, occurredAt: '' })
        await here.bus.publish(named('order.paid'))
      })
      await settle()
    }, shared)

    expect(messages.map(message => (JSON.parse(message) as { events: { name: string }[] }).events.map(each => each.name))).toEqual([['order.placed', 'order.paid']])
    expect(seen).toEqual(['order.placed', 'order.odd', 'order.paid'])
    expect(logged.filter(line => line.level === 'error').map(line => line.message)).toEqual(["[EventBus] could not tell the instances of 'order.odd'"])
  })

  test('splits the events of a commit into messages of at most 256 KB, one bigger alone, in order', async () => {
    const { open, messages } = instances()
    const here = open()
    const there = open()
    const seen: string[] = []
    here.bus.subscribe('file.*', () => {}, { strategy: 'broadcast' })
    there.bus.subscribe('file.*', each => void seen.push(each.name), { strategy: 'broadcast' })
    const sized = (name: string, kb: number): EventRecord => ({ name, payload: 'x'.repeat(kb * 1024), occurredAt: '' })

    await here.database.run(async () => {
      await here.bus.publish(sized('file.one', 100))
      await here.bus.publish(sized('file.two', 100))
      await here.bus.publish(sized('file.three', 100))
      await here.bus.publish(sized('file.big', 300))
      await here.bus.publish(sized('file.small', 1))
    })
    await settle()

    expect(messages.map(message => (JSON.parse(message) as { events: { name: string }[] }).events.map(each => each.name))).toEqual([['file.one', 'file.two'], ['file.three'], ['file.big'], ['file.small']])
    expect(messages.slice(0, 2).every(message => Buffer.byteLength(message) <= 256 * 1024)).toBe(true)
    expect(seen).toEqual(['file.one', 'file.two', 'file.three', 'file.big', 'file.small'])
  })

  test('hears only the events its `when` takes, on every instance', async () => {
    const { open } = instances()
    const here = open()
    const there = open()
    const seen: unknown[] = []
    const when = (payload: unknown) => payload !== 'user.deleted'
    here.bus.subscribe('user.*', each => void seen.push(['here', each.payload]), { strategy: 'broadcast', when })
    there.bus.subscribe('user.*', each => void seen.push(['there', each.payload]), { strategy: 'broadcast', when })

    await here.bus.publish(named('user.created'))
    await here.bus.publish(named('user.deleted'))
    await settle()

    expect(seen).toEqual([['here', 'user.created'], ['there', 'user.created']])
  })

  test('that throws is logged, and keeps none of the others from running', async () => {
    const { open, platform: shared } = instances()
    const here = open()
    const there = open()
    const seen: string[] = []
    there.bus.subscribe('user.created', () => {
      throw new Error('boom')
    }, { strategy: 'broadcast' })
    there.bus.subscribe('user.created', () => void seen.push('second'), { strategy: 'broadcast' })
    here.bus.subscribe('user.created', () => void seen.push('here'), { strategy: 'broadcast' })

    const logged = await linesOf(async () => {
      await here.bus.publish(named('user.created'))
      await settle()
    }, shared)

    expect(seen.sort()).toEqual(['here', 'second'])
    expect(logged.filter(line => line.level === 'error').map(line => line.message)).toEqual(["[EventBus] handler error for 'user.created'"])
  })

  test('runs as no actor, with the platform and the clock of its context', async () => {
    const { open } = instances()
    const here = open()
    const there = open(new TestClock('2026-03-01T10:00:00.000Z'))
    const seen: unknown[] = []
    there.bus.subscribe('test.happened', () => {
      try {
        seen.push(currentActor())
      } catch (error) {
        seen.push(error instanceof NoActor ? 'nobody' : error)
      }
      seen.push(now().toISOString())
    }, { strategy: 'broadcast' })
    here.bus.subscribe('test.happened', () => {}, { strategy: 'broadcast' })

    await runAsActor({ userId: 'ana' }, () => here.bus.publish(event))
    await settle()

    expect(seen).toEqual(['nobody', '2026-03-01T10:00:00.000Z'])
  })

  test('logs a message it cannot read, and is told it may have missed events', async () => {
    const { cluster, open, platform: shared } = instances()
    const here = open()
    const seen: string[] = []
    here.bus.subscribe('user.*', () => void seen.push('ran'), { strategy: 'broadcast', missed: () => void seen.push('missed') })

    const logged = await linesOf(async () => {
      for (const message of ['not json', 'null', '[{"id":"e1","name":"user.created","payload":1,"occurredAt":"","actor":null}]', '{"from":"x","events":[{"name":"user.created"}]}']) {
        await cluster.publish(eventsChannel('shop'), message)
      }
      await settle()
    }, shared)

    expect(seen).toEqual(Array(4).fill('missed'))
    expect(logged.filter(line => line.level === 'error').map(line => line.message)).toEqual(Array(4).fill('[EventBus] could not read the events an instance told'))
  })

  test('a failing publish is logged, never thrown at whatever published, which still runs its own', async () => {
    const { cluster, open, platform: shared } = instances()
    const here = open()
    const seen: string[] = []
    here.bus.subscribe('user.created', () => void seen.push('ran'), { strategy: 'broadcast', missed: () => void seen.push('missed') })
    cluster.publish = async () => {
      throw new Error('down')
    }

    const logged = await linesOf(async () => {
      await here.bus.publish(named('user.created'))
      await settle()
    }, shared)

    expect(seen).toEqual(['ran'])
    expect(logged.filter(line => line.level === 'error').map(line => line.message)).toEqual(['[EventBus] could not tell the instances of events'])
  })

  test('unsubscribing ends that one only, and a closed instance hears no more', async () => {
    const { open } = instances()
    const here = open()
    const there = open()
    const gone = open()
    const seen: string[] = []
    const unsubscribe = there.bus.subscribe('user.created', () => void seen.push('gone'), { strategy: 'broadcast' })
    there.bus.subscribe('user.created', () => void seen.push('stays'), { strategy: 'broadcast' })
    here.bus.subscribe('user.created', () => {}, { strategy: 'broadcast' })
    gone.bus.subscribe('user.created', () => void seen.push('closed'), { strategy: 'broadcast' })

    unsubscribe()
    await gone.close()
    await here.bus.publish(named('user.created'))
    await settle()

    expect(seen).toEqual(['stays'])
  })

  test('is told when its instance may have missed events, as its cluster says', async () => {
    class Reconnecting extends MemoryCluster {
      readonly missed: (() => void)[] = []
      override subscribe(channel: string, listener: (message: string) => void, missed?: () => void): () => void {
        if (missed) {
          this.missed.push(missed)
        }
        return super.subscribe(channel, listener)
      }
    }
    const cluster = new Reconnecting()
    const base = new ContextBase({ name: 'shop', platform: new Platform({ cluster }), database: new MemoryDatabase() })
    const seen: string[] = []
    base.bus.subscribe('user.*', () => {}, { strategy: 'broadcast', missed: () => void seen.push('users') })
    base.bus.subscribe('order.*', () => {}, { strategy: 'broadcast' })
    base.bus.subscribe('order.*', () => void seen.push('in memory'), { strategy: 'fire-and-forget' })

    for (const missed of cluster.missed) {
      missed()
    }
    await settle()

    expect(seen).toEqual(['users'])
  })

  test('leaves the others as they were: one in memory runs only where it was published, a handler is a job', async () => {
    const { open } = instances()
    const here = open()
    const there = open()
    const seen: string[] = []
    here.bus.subscribe('order.placed', () => void seen.push('here'))
    there.bus.subscribe('order.placed', () => void seen.push('there'))
    there.bus.subscribe('order.placed', () => {}, { strategy: 'handler', queue: 'mailer.send_on_order.placed' })

    await here.bus.publish(named('order.placed'))
    await settle()

    expect(seen).toEqual(['here'])
    expect(await there.worker.enqueue({ ...named('order.placed'), id: 'e2', actor: null })).toEqual(['mailer.send_on_order.placed'])
  })
})
