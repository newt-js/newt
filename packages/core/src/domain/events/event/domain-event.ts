import { z }                from 'zod'
// --------------------------------------------------------
import { now }              from '../../clock/clock'
import type { Plain }       from '../../value-objects/plain/plain'
import type { ValueBrand }  from '../../value-objects/plain/plain'
import { plain }            from '../../value-objects/plain/plain'
import type { EventRecord } from './event-record'
import type { Json }        from './event-record'

type Nothing = null | undefined

type PrimitiveOf<B> = [B] extends [string] ? string : [B] extends [number] ? number : B

/** What a branded output was before its brand: its input, when that is a string or a number, literals kept. */
type Unbrand<T, I> = [Exclude<I, Nothing>] extends [string | number]
  ? [Exclude<T, Nothing>] extends [Exclude<I, Nothing> & (z.$brand | ValueBrand)] ? Exclude<I, Nothing> : PrimitiveOf<Exclude<T, Nothing>>
  : Exclude<T, Nothing>

type Unbranded<T, I> =
  [Exclude<T, Nothing>] extends [never] ? T
    : [T] extends [z.$brand | ValueBrand | Nothing] ? Unbrand<T, I> | Extract<T, Nothing>
      : [T] extends [readonly unknown[]] ? { [K in keyof T]: Unbranded<T[K], K extends keyof Exclude<I, Nothing> ? Exclude<I, Nothing>[K] : never> }
        : [T] extends [Record<string, unknown>] ? { [K in keyof T]: Unbranded<T[K], K extends keyof Exclude<I, Nothing> ? Exclude<I, Nothing>[K] : never> }
          : T

/**
 * A schema whose payload is read again as it was stored: it gives back what it takes, no transforms or defaults, but
 * for value objects, which it makes of their values. Brands are taken on strings and numbers only, enums and literals of
 * them too.
 */
export type EventSchema<Schema extends z.ZodType, In = Plain<z.input<Schema>>, Out = Unbranded<Plain<z.output<Schema>>, Plain<z.input<Schema>>>> =
  [Out] extends [Json] ? [In, Out] extends [Out, In] ? Schema : never : never

/** What an event's class says of itself: its name, and the schema of what it carries. */
type EventClassOf = { readonly eventName?: unknown, readonly schema?: unknown }

/**
 * An event of a module, to extend: its class says its name and the schema of its payload, which parses what it is
 * given. It carries its payload as JSON, each value object as its value, and a worker is given it as the schema makes
 * it, value objects and all. The schema gives back what it takes, as a stored payload is read again: no transforms or
 * defaults.
 *
 * ```ts
 * export class Order_Placed extends DomainEvent<typeof OrderSchema> {
 *   static readonly eventName = 'order.placed'
 *   static readonly schema = OrderSchema
 * }
 * ```
 */
export abstract class DomainEvent<Schema extends z.ZodType> implements EventRecord<Plain<z.output<Schema>> & Json> {

  readonly name: string
  readonly occurredAt = now().toISOString()
  readonly payload: Plain<z.output<Schema>> & Json

  constructor(payload: z.input<Schema>) {
    const { eventName, schema } = new.target as EventClassOf
    if (typeof eventName !== 'string' || !(schema instanceof z.ZodType)) {
      throw new Error(`An event's class says its name and its payload's schema, static readonly eventName and schema: ${new.target.name} does not`)
    }
    const parsed = schema.safeParse(payload)
    if (!parsed.success) {
      throw new InvalidEvent(eventName, parsed.error)
    }
    this.name = eventName
    this.payload = plain(parsed.data) as Plain<z.output<Schema>> & Json
  }

  /** Its payload as its schema makes it, value objects and all: what a worker is given, `Order_Placed['data']`. */
  get data(): z.output<Schema> {
    return (this.constructor as unknown as { schema: Schema }).schema.parse(this.payload)
  }

}

/**
 * An event's class: its name, the schema of what it carries, and its constructor. `TPayload` is what its schema makes
 * of a payload, value objects and all: what a worker is given.
 */
export type DomainEventClass<TPayload, TInput = never> = {
  readonly eventName: string
  readonly schema: z.ZodType<TPayload, unknown>
  new(payload: TInput): EventRecord
}

export class InvalidEvent extends Error {
  constructor(event: string, error: z.ZodError) {
    const where = (path: PropertyKey[]) => path.map(String).join('.') || '(root)'
    super(`${event}'s payload does not pass its schema: ${error.issues.map(issue => `${where(issue.path)}: ${issue.message}`).join('; ')}`)
    this.name = 'InvalidEvent'
    this.cause = error
  }
}
