import type { EventRecord } from './event-record'
import type { Json }        from './json'

export type DomainEventClass<TPayload extends Json> = {
  readonly eventName: string
  new(payload: TPayload): EventRecord<TPayload>
}
