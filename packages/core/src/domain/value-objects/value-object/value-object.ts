import { z }               from 'zod'
// --------------------------------------------------------
import type { KnownError } from '../../errors/known-error/known-error'
import { ValidationError } from '../../errors/validation-error/validation-error'

export type Primitive = string | number | boolean

/** A class of value objects, as its statics see it. */
type ValueClass = {
  new(value: never): ValueObject<Primitive>
  readonly rules: z.ZodType<Primitive, Primitive>
  invalid(value: unknown): KnownError
}

const schemas = new WeakMap<object, z.ZodType>()

export class InvalidValue extends ValidationError<{ type: string }> {
  readonly code = 'invalid_value'
  constructor(type: string, value: unknown) {
    super(`'${String(value)}' is not a valid ${type}`, { type })
  }
}

/**
 * A value of the domain, to extend: its class says the rules of what it holds, `rules`, and holds the logic of it.
 * A subclass is all its parent is, and narrows its rules or adds its own:
 *
 * ```ts
 * export class OrderId extends Uuid {
 *   declare private readonly isOrderId: true
 * }
 *
 * export class OrderDate extends Day {
 *   isLate(): boolean { return this.isBefore(Day.today()) }
 * }
 * ```
 *
 * `new OrderId(text)` checks it and throws its error, `invalid`, for anything else. A schema keeps it as its
 * `schema()`: an entity holds the object, and its row, its DTO and its events the value.
 */
export abstract class ValueObject<T extends Primitive> {

  /** The rules of what it holds: a subclass narrows its parent's. */
  static readonly rules: z.ZodType<Primitive, Primitive> = z.union([z.string(), z.number(), z.boolean()])

  /** The error it throws for what its rules refuse. */
  static invalid(value: unknown): KnownError {
    return new InvalidValue(this.name, value)
  }

  /** The field of a schema that holds one: the value in a row, a DTO or an event, the object in an entity. */
  static schema<C extends ValueClass>(this: C): z.ZodType<InstanceType<C>, InstanceType<C>['value'] | InstanceType<C>> {
    const known = schemas.get(this)
    if (known) {
      return known as z.ZodType<InstanceType<C>, InstanceType<C>['value'] | InstanceType<C>>
    }
    const schema = z.codec(z.union([z.instanceof(this), this.rules]), z.instanceof(this), {
      decode: value => ((value as unknown) instanceof ValueObject ? value : new this(value as never)) as InstanceType<C>,
      encode: value => value.value,
    })
    schemas.set(this, schema)
    return schema as unknown as z.ZodType<InstanceType<C>, InstanceType<C>['value'] | InstanceType<C>>
  }

  readonly value: T

  constructor(value: T) {
    const kind = new.target as unknown as ValueClass
    const parsed = kind.rules.safeParse(value)
    if (!parsed.success) {
      throw kind.invalid(value)
    }
    this.value = parsed.data as T
  }

  /** Whether it is the same value, of the same class. */
  equals(other: ValueObject<Primitive> | null | undefined): boolean {
    return other?.constructor === this.constructor && other.value === this.value
  }

  toJSON(): T {
    return this.value
  }

  toString(): string {
    return String(this.value)
  }

}
