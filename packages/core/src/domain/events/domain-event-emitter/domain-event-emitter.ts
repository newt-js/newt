import type { z }                from 'zod'
// --------------------------------------------------------
import type { Plain }            from '../../value-objects/plain/plain'
import type { EventBus }         from '../bus/event-bus'
import { eventOfQueue }          from '../event-of-queue/event-of-queue'
import type { EventSchema }      from '../event/domain-event'
import type { DomainEventClass } from '../event/domain-event-class'
import type { EventMeta }        from '../event/event-meta'
import type { Json }             from '../event/json'
import type { PublishedEvent }   from '../event/published-event'
import { EVENT_EMITTER_BRAND }   from '../is-event-emitter/is-event-emitter'
import type { Subscription }     from '../subscription/subscription'

/** What a handler is given of an event of the class `C`: what its schema makes of a payload. */
export type PayloadOf<C> = C extends DomainEventClass<infer P> ? P : never

/**
 * The class as it is when its schema is one an event takes (`EventSchema`) and parses what the class carries: the
 * schema it says is the one it extends `DomainEvent` with. `never` when not, which an emitter refuses.
 */
type Checked<C> = C extends { readonly schema: infer S extends z.ZodType, new(payload: never): { payload: infer P } }
  ? [S] extends [EventSchema<S>] ? [P, Plain<z.output<S>>] extends [Plain<z.output<S>>, P] ? C : never : never
  : C

/**
 * The events of one class, on the bus of the context that publishes them: it publishes them as JSON, and gives each
 * handler what its schema makes of one. A module holds one per event others may react to, in its `events`:
 * `created: new DomainEventEmitter(this.bus, Order_Created)`.
 */
export class DomainEventEmitter<C extends DomainEventClass<any>> {

  constructor(
    private readonly bus: EventBus,
    private readonly eventClass: C & Checked<C>,
  ) {}

  get [EVENT_EMITTER_BRAND](): true {
    return true
  }

  get name(): string {
    return this.eventClass.eventName
  }

  subscribe<TSeen extends PayloadOf<C> = PayloadOf<C>>(handler: (payload: TSeen, meta: EventMeta) => unknown, subscription: Subscription<PayloadOf<C>, TSeen>): () => void {
    if (subscription.strategy === 'handler' && eventOfQueue(subscription.queue) !== this.name) {
      throw new Error(`A handler's queue is '<module>.<use case>_on_${this.name}': '${subscription.queue}' is not`)
    }
    const { schema } = this.eventClass
    const { when } = subscription
    const run = async ({ id, name, payload, occurredAt, actor }: PublishedEvent, signal?: AbortSignal) => {
      await handler(schema.parse(payload) as TSeen, { id, name, occurredAt, actor: actor ?? null, ...(signal ? { signal } : {}) })
    }
    const seen = when ? { ...subscription, when: (payload: Json) => when(schema.parse(payload)) } : subscription
    return this.bus.subscribe(this.name, run, seen as Subscription)
  }
}
