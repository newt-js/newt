import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
import { z }                  from 'zod'
// --------------------------------------------------------
import type { Clock }         from '../../clock/clock'
import { clockScope }         from '../../clock/clock-scope/clock-scope'
import { Uuid }               from '../../value-objects/uuid/uuid'
import type { EventBus }      from '../bus/event-bus'
import type { EventHandler }  from '../bus/event-handler'
import { DomainEventEmitter } from '../domain-event-emitter/domain-event-emitter'
import { InvalidEvent }       from '../invalid-event/invalid-event'
import { DomainEvent }        from './domain-event'

const OrderSchema = z.object({ id: z.string(), total: z.number() })

class Order_Placed extends DomainEvent<typeof OrderSchema> {
  static readonly eventName = 'order.placed'
  static readonly schema = OrderSchema
}

const bus: EventBus = { publish: () => {}, subscribe: () => () => {} }

describe('DomainEvent', () => {
  test('is extended by a class of event, which says its name and schema, and is made with its payload and when it happened, by the clock', () => {
    const clock: Clock = { now: () => new Date('2026-01-01T00:00:00.000Z') }
    const placed = clockScope.run(clock, () => new Order_Placed({ id: 'o1', total: 10 }))

    expect(Order_Placed.eventName).toBe('order.placed')
    expect(placed.name).toBe('order.placed')
    expect(placed.payload).toEqual({ id: 'o1', total: 10 })
    expect(placed.occurredAt).toBe('2026-01-01T00:00:00.000Z')
    expect(placed).toBeInstanceOf(Order_Placed)
  })

  test('refuses a payload its schema does not take', () => {
    expect(() => new Order_Placed({ id: 'o1', total: 'ten' } as never)).toThrow(InvalidEvent)
  })

  test('refuses a class that does not say its name or its schema', () => {
    class Order_Nameless extends DomainEvent<typeof OrderSchema> {
      static readonly schema = OrderSchema
    }

    expect(() => new Order_Nameless({ id: 'o1', total: 10 })).toThrow("An event's class says its name and its payload's schema, static readonly eventName and schema: Order_Nameless does not")
  })

  test('fits an emitter, which types its handlers with the payload', () => {
    const placed = new DomainEventEmitter(bus, Order_Placed)

    placed.subscribe(order => order.total.toFixed(), { strategy: 'fire-and-forget' })
    // @ts-expect-error the payload has no `color`
    placed.subscribe(order => order.color, { strategy: 'fire-and-forget' })
    expect(placed.name).toBe('order.placed')
  })

  test('only takes a payload that is JSON', () => {
    const DueSchema = z.object({ dueAt: z.date() })
    class Invoice_Due extends DomainEvent<typeof DueSchema> {
      static readonly eventName = 'invoice.due'
      static readonly schema = DueSchema
    }
    // @ts-expect-error a Date would reach a handler as a string
    new DomainEventEmitter(bus, Invoice_Due)
  })

  test('takes a branded value, a value object, whose JSON is the same: its payload keeps the brand', () => {
    const OrderId = z.string().brand<'OrderId'>()
    const CreatedSchema = z.object({ id: OrderId, lines: z.array(z.object({ sku: z.string().brand<'Sku'>() })), note: z.string().brand<'Note'>().optional() })
    class Order_Created extends DomainEvent<typeof CreatedSchema> {
      static readonly eventName = 'order.created'
      static readonly schema = CreatedSchema
    }
    new DomainEventEmitter(bus, Order_Created)
    const created = new Order_Created({ id: OrderId.parse('o1'), lines: [] })
    const id: z.output<typeof OrderId> = created.payload.id

    expect(id).toBe(OrderId.parse('o1'))
  })

  test('an emitter takes brands on strings and numbers alone', () => {
    const WeighedSchema = z.object({ grams: z.number().brand<'Grams'>() })
    class Order_Weighed extends DomainEvent<typeof WeighedSchema> {
      static readonly eventName = 'order.weighed'
      static readonly schema = WeighedSchema
    }
    const FlaggedSchema = z.object({ urgent: z.boolean().brand<'Urgent'>() })
    class Order_Flagged extends DomainEvent<typeof FlaggedSchema> {
      static readonly eventName = 'order.flagged'
      static readonly schema = FlaggedSchema
    }

    new DomainEventEmitter(bus, Order_Weighed)
    // @ts-expect-error a brand on a boolean is not one a value object makes
    new DomainEventEmitter(bus, Order_Flagged)
  })

  test('an emitter takes only a schema that gives back what it takes, as a stored payload is read again', () => {
    const RenamedSchema = z.object({ words: z.string().transform(words => words.split(' ').length) })
    class Card_Renamed extends DomainEvent<typeof RenamedSchema> {
      static readonly eventName = 'card.renamed'
      static readonly schema = RenamedSchema
    }
    const SizedSchema = z.object({ size: z.number().default(1) })
    class Card_Sized extends DomainEvent<typeof SizedSchema> {
      static readonly eventName = 'card.sized'
      static readonly schema = SizedSchema
    }

    // @ts-expect-error a transform takes a string and gives a number
    new DomainEventEmitter(bus, Card_Renamed)
    // @ts-expect-error a default takes a payload without it
    new DomainEventEmitter(bus, Card_Sized)
  })

  test('an emitter takes only a class whose schema is the one it extends DomainEvent with', () => {
    const OtherSchema = z.object({ id: z.string() })
    class Order_Mixed extends DomainEvent<typeof OrderSchema> {
      static readonly eventName = 'order.mixed'
      static readonly schema = OtherSchema
    }

    // @ts-expect-error its schema carries no total, as its class says
    new DomainEventEmitter(bus, Order_Mixed)
  })

  test('carries its value objects as their values, and hands a handler the objects again', async () => {
    class CartId extends Uuid {
      declare private readonly isCartId: true
    }
    const CartSchema = z.object({ id: CartId.schema(), items: z.number() })
    class Cart_Emptied extends DomainEvent<typeof CartSchema> {
      static readonly eventName = 'cart.emptied'
      static readonly schema = CartSchema
    }
    let handler: EventHandler = async () => {}
    const listening: EventBus = { publish: () => {}, subscribe: (_, given) => { handler = given; return () => {} } }
    const emptied = new DomainEventEmitter(listening, Cart_Emptied)
    const seen: CartId[] = []
    emptied.subscribe(cart => seen.push(cart.id), { strategy: 'fire-and-forget' })
    const id = CartId.generate()
    const event = new Cart_Emptied({ id, items: 0 })

    expect(event.payload as object).toEqual({ id: id.value, items: 0 })
    await handler(JSON.parse(JSON.stringify({ ...event, id: 'e1', actor: null })))
    expect(seen).toEqual([id])
    expect(seen[0]).toBeInstanceOf(CartId)
  })
})
