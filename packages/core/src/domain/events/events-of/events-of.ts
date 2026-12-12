import type { z }                from 'zod'
// --------------------------------------------------------
import type { EventBus }         from '../bus/event-bus'
import { DomainEventEmitter }    from '../domain-event-emitter/domain-event-emitter'
import type { EventSchema }      from '../event/domain-event'
import type { DomainEventClass } from '../event/domain-event-class'
import type { Json }             from '../event/json'

export type EmittersOf<Classes> = {
  readonly [K in keyof Classes]: Classes[K] extends DomainEventClass<infer Payload extends Json> ? DomainEventEmitter<Payload> : never
}

/**
 * Each class as it is when its schema is one an event takes (`EventSchema`) and parses what the class carries: the
 * schema it says is the one it extends `DomainEvent` with. `never` when not, which eventsOf refuses.
 */
type Checked<Classes> = {
  [K in keyof Classes]: Classes[K] extends { readonly schema: infer S extends z.ZodType<Json, Json> } & DomainEventClass<infer Payload extends Json>
    ? [S] extends [EventSchema<S>] ? [Payload, z.output<S>] extends [z.output<S>, Payload] ? Classes[K] : never : never
    : Classes[K]
}

export function eventsOf<Classes extends Record<string, DomainEventClass<any>>>(bus: EventBus, classes: Classes & Checked<Classes>): EmittersOf<Classes> {
  return Object.fromEntries(Object.entries(classes).map(([key, eventClass]) => [key, new DomainEventEmitter(bus, eventClass)])) as EmittersOf<Classes>
}
