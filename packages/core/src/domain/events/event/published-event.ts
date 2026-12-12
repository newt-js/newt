import { EventId }          from '../../value-objects/event-id/event-id'
import type { EventRecord } from './event-record'
import type { Json }        from './json'

export type PublishedEvent<T extends Json = Json> = EventRecord<T> & { id: EventId, actor: string | null }
