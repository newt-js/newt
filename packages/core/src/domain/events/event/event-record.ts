export type Json = string | number | boolean | null | readonly Json[] | { readonly [key: string]: Json | undefined }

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

export type PublishedEvent<T extends Json = Json> = EventRecord<T> & { id: string, actor: string | null }
