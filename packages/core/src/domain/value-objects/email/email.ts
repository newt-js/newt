import { z }               from 'zod'
// --------------------------------------------------------
import { ValidationError } from '../../errors/validation-error/validation-error'
import { Text }            from '../text/text'

const MAX_LENGTH = 254

export class InvalidEmail extends ValidationError<{ email: string }> {
  readonly code = 'invalid_email'
  constructor(email: string) {
    super(`'${email}' is not a valid email`, { email })
  }
}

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
