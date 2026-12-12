import type { EventRecord } from './event-record'
import type { Json }        from './json'

export type PublishedEvent<T extends Json = Json> = EventRecord<T> & { id: string, actor: string | null }
