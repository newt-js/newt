import type { DomainEventEmitter } from './domain-event-emitter/domain-event-emitter'
import type { DomainEventClass }   from './event/domain-event'
import type { EventRecord }        from './event/event-record'
import type { PublishedEvent }     from './event/event-record'

export interface EventBus extends EventPublisher {
  subscribe(pattern: string, handler: EventHandler, subscription?: Subscription): () => void
}

export interface EventPublisher {
  publish(event: EventRecord): void | Promise<void>
}

export type EventHandler = (event: PublishedEvent, signal?: AbortSignal) => void | Promise<void>

/** A handler's queue: `<module>.<use case>_on_<event>`. */
export type HandlerQueue = `${string}.${string}_on_${string}`

export type Subscription<TPayload = unknown, TSeen extends TPayload = TPayload> = (
  | {
      strategy: 'fire-and-forget'
    }
  | {
      strategy: 'handler'
      queue: HandlerQueue
      attempts?: number
    }
  | {
      strategy: 'broadcast'
      /** Called when this instance may have missed some of the events: its connection to the others dropped and came back. */
      missed?: () => void
    }
) & {
  when?: ((payload: TPayload) => payload is TSeen) | ((payload: TPayload) => boolean)
}

/** What a dependency needs of an emitter: to subscribe to its events, given as its schema makes them. */
export type EventSource<TPayload> = Pick<DomainEventEmitter<DomainEventClass<TPayload>>, 'subscribe'>
