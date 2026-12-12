import type { DomainEventEmitter } from '../domain-event-emitter/domain-event-emitter'
import type { DomainEventClass }   from '../event/domain-event-class'

/** What a dependency needs of an emitter: to subscribe to its events, given as its schema makes them. */
export type EventSource<TPayload> = Pick<DomainEventEmitter<DomainEventClass<TPayload>>, 'subscribe'>
