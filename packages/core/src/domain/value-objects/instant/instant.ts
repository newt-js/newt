import { z }           from 'zod'
// --------------------------------------------------------
import { now }         from '../../clock/now/now'
import { ValueObject } from '../value-object/value-object'

/** A moment, in ISO 8601 and UTC, `2026-12-31T23:59:59.000Z`, to extend: `class ShippedAt extends Instant`. */
export class Instant extends ValueObject<string> {

  static override readonly rules: z.ZodType<string, string> = z.iso.datetime()

  /** Now, of the class it is called on: `ShippedAt.now()`. */
  static now<C extends new(value: string) => Instant>(this: C): InstanceType<C> {
    return new this(now().toISOString()) as InstanceType<C>
  }

  isBefore(other: Instant): boolean {
    return this.toDate() < other.toDate()
  }

  isAfter(other: Instant): boolean {
    return this.toDate() > other.toDate()
  }

  toDate(): Date {
    return new Date(this.value)
  }

}
