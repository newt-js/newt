import { z }            from 'zod'
// --------------------------------------------------------
import { Text }         from '../text/text'
import { InvalidEmail } from './invalid-email/invalid-email'

const MAX_LENGTH = 254

/** An email address, trimmed and in lower case. */
export class Email extends Text {

  declare private readonly isEmail: true

  static override readonly rules: z.ZodType<string, string> = z.string().trim().toLowerCase().pipe(z.email().max(MAX_LENGTH))

  static override invalid(value: unknown): InvalidEmail {
    return new InvalidEmail(String(value))
  }

  /** What comes after its @: `example.com`. */
  get domain(): string {
    return this.value.slice(this.value.lastIndexOf('@') + 1)
  }

}
