import { z }           from 'zod'
// --------------------------------------------------------
import { ValueObject } from '../value-object/value-object'

/** A text of the domain, to extend: a subclass narrows its rules, `z.string().trim().min(1).max(100)`. */
export class Text extends ValueObject<string> {

  static override readonly rules: z.ZodType<string, string> = z.string()

  get length(): number {
    return this.value.length
  }

  isEmpty(): boolean {
    return this.value.length === 0
  }

}
