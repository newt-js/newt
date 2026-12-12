import type { EventRecord } from '../event/event-record'

export interface EventPublisher {
  publish(event: EventRecord): void | Promise<void>
}
