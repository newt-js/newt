import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { z }                from 'zod'
// --------------------------------------------------------
import type { EventBus }    from '../bus/event-bus'
import type { EventRecord } from '../event/event-record'
import { eventsOf }         from './events-of'

class Placed implements EventRecord<{ id: string }> {
  static readonly eventName = 'order.placed'
  static readonly schema = z.object({ id: z.string() })
  readonly id = 'e1'
  readonly name = Placed.eventName
  readonly occurredAt = ''
  constructor(readonly payload: { id: string }) {}
}

class Confirmed implements EventRecord<{ id: string }> {
  static readonly eventName = 'order.confirmed'
  static readonly schema = z.object({ id: z.string() })
  readonly id = 'e2'
  readonly name = Confirmed.eventName
  readonly occurredAt = ''
  constructor(readonly payload: { id: string }) {}
}

describe('eventsOf', () => {
  test('gives each event its own emitter, named after it', () => {
    const patterns: string[] = []
    const bus: EventBus = {
      publish: () => {},
      subscribe: pattern => {
        patterns.push(pattern)
        return () => {}
      },
    }
    const events = eventsOf(bus, { placed: Placed, confirmed: Confirmed })

    events.placed.subscribe(() => {}, { strategy: 'fire-and-forget' })
    events.confirmed.subscribe(() => {}, { strategy: 'fire-and-forget' })

    expect([events.placed.name, events.confirmed.name]).toEqual(['order.placed', 'order.confirmed'])
    expect(patterns).toEqual(['order.placed', 'order.confirmed'])
  })
})
