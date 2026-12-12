import { z }           from 'zod'
// --------------------------------------------------------
import { now }         from '../../clock/now/now'
import { ValueObject } from '../value-object/value-object'

const DAY_MS = 24 * 60 * 60 * 1000

/** A day of the calendar, `2026-12-31`, to extend: `class OrderDate extends Day`. */
export class Day extends ValueObject<string> {

  static override readonly rules: z.ZodType<string, string> = z.iso.date()

  /** Today, in UTC, of the class it is called on: `OrderDate.today()`. */
  static today<C extends new(value: string) => Day>(this: C): InstanceType<C> {
    return new this(now().toISOString().slice(0, 10)) as InstanceType<C>
  }

  isBefore(other: Day): boolean {
    return this.value < other.value
  }

  isAfter(other: Day): boolean {
    return this.value > other.value
  }

  /** The day `days` after it, or before it when negative, of its own class. */
  addDays(days: number): this {
    const next = new Date(this.toDate().getTime() + days * DAY_MS).toISOString().slice(0, 10)
    return new (this.constructor as new(value: string) => this)(next)
  }

  /** Its midnight, in UTC. */
  toDate(): Date {
    return new Date(`${this.value}T00:00:00.000Z`)
  }

}
