import { DomainEventEmitter } from '../domain-event-emitter/domain-event-emitter'

export type EventSource<TPayload> = Pick<DomainEventEmitter<TPayload>, 'subscribe'>
