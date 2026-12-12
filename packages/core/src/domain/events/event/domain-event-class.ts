import type { z }           from 'zod'
// --------------------------------------------------------
import type { EventRecord } from './event-record'

/**
 * An event's class: its name, the schema of what it carries, and its constructor. `TPayload` is what its schema makes
 * of a payload, value objects and all: what a worker is given.
 */
export type DomainEventClass<TPayload, TInput = never> = {
  readonly eventName: string
  readonly schema: z.ZodType<TPayload, unknown>
  new(payload: TInput): EventRecord
}
