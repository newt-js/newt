import type { Json } from './json'

/** An event as it travels: its name, what it carries and when it happened; its id and actor once published. */
export type EventRecord<T extends Json = Json> = {
  id?: string
  name: string
  payload: T
  occurredAt: string
  actor?: string | null
}
