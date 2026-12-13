import type { EventRecord }  from '../event/event-record'
import type { Subscription } from '../subscription/subscription'
import type { EventHandler } from './event-handler'

export interface EventBus extends EventPublisher {
  subscribe(pattern: string, handler: EventHandler, subscription?: Subscription): () => void
}

export interface EventPublisher {
  publish(event: EventRecord): void | Promise<void>
}
