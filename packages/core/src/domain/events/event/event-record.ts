import type { Json } from './json'

/** An event as it travels: its name, what it carries and when it happened; its id and actor once published. */
export type EventRecord<T extends Json = Json> = {
  id?: string
  name: string
  payload: T
  occurredAt: string
  actor?: string | null
}

/** What a handler is given of an event besides its payload. */
export type EventMeta = { id: string, name: string, occurredAt: string, actor: string | null, signal?: AbortSignal }
