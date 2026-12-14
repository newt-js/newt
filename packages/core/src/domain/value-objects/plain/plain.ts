import type { z }         from 'zod'
// --------------------------------------------------------
import type { Json }      from '../../events/event/event-record'
import type { Primitive } from '../value-object/value-object'
import { ValueObject }    from '../value-object/value-object'

declare const valueOf: unique symbol

/** The value of a value object, as JSON: its value, branded with its class, so an OrderId's is no UserId's. */
export type ValueOf<T extends ValueObject<Primitive>> = T['value'] & ValueBrand<T>

/** The brand of a value object's value. */
export type ValueBrand<T = unknown> = { readonly [valueOf]: T }

/** What a value is as JSON: each value object, its value, branded with its class. */
export type Plain<T> =
  T extends ValueObject<Primitive> ? ValueOf<T>
    : T extends Json | undefined | Date | ((...args: never[]) => unknown) ? T
      : T extends readonly unknown[] ? { [K in keyof T]: Plain<T[K]> }
        : T extends object ? { [K in keyof T]: Plain<T[K]> }
          : T

/** What a schema's objects are as JSON, in a row, a DTO or an event: `DTO<typeof OrderSchema>`. */
export type DTO<Schema extends z.ZodType> = Plain<z.output<Schema>>

/** A value as JSON: each value object in it, at any depth, its value. */
export function plain<T>(value: T): Plain<T> {
  if (value instanceof ValueObject) {
    return value.value as Plain<T>
  }
  if (Array.isArray(value)) {
    return value.map(plain) as Plain<T>
  }
  if (value !== null && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, plain(each)])) as Plain<T>
  }
  return value as Plain<T>
}
