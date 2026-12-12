import type { EventBus }         from '../bus/event-bus'
import { eventOfQueue }          from '../event-of-queue/event-of-queue'
import type { DomainEventClass } from '../event/domain-event-class'
import type { EventMeta }        from '../event/event-meta'
import type { Json }             from '../event/json'
import type { PublishedEvent }   from '../event/published-event'
import { EVENT_EMITTER_BRAND }   from '../is-event-emitter/is-event-emitter'
import type { Subscription }     from '../subscription/subscription'

/** The events of one class: it publishes them as JSON, and gives each handler what its schema makes of one. */
export class DomainEventEmitter<TPayload> {

  constructor(
    private readonly bus: EventBus,
    private readonly eventClass: DomainEventClass<TPayload>,
  ) {}

  get [EVENT_EMITTER_BRAND](): true {
    return true
  }

  get name(): string {
    return this.eventClass.eventName
  }

  subscribe<TSeen extends TPayload = TPayload>(handler: (payload: TSeen, meta: EventMeta) => unknown, subscription: Subscription<TPayload, TSeen>): () => void {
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
