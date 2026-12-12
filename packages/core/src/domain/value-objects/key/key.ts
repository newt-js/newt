import { z }          from 'zod'
// --------------------------------------------------------
import { Text }       from '../text/text'
import { InvalidKey } from './invalid-key/invalid-key'

/**
 * A key: 1 to 200 letters, digits, `.`, `_`, `:` or `-`. A subclass narrows it to its own pattern:
 * `static override readonly rules = z.string().regex(/^[a-z0-9-]+$/)`.
 */
export class Key extends Text {

  declare private readonly isKey: true

  static override readonly rules: z.ZodType<string, string> = z.string().regex(/^[A-Za-z0-9._:-]{1,200}$/)

  static override invalid(): InvalidKey {
    return new InvalidKey(this.name)
  }

}
