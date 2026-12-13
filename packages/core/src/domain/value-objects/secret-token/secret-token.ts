import { createHash }      from 'node:crypto'
import { z }               from 'zod'
// --------------------------------------------------------
import { ValidationError } from '../../errors/validation-error/validation-error'
import { Text }            from '../text/text'

export class InvalidSecretToken extends ValidationError {
  readonly code = 'invalid_secret_token'
  constructor() {
    super('The token is not valid')
  }
}

/** A random secret, as a sign-in token: 43 characters of base64url. Keep its `hash()`, never it. */
export class SecretToken extends Text {

  declare private readonly isSecretToken: true

  static override readonly rules: z.ZodType<string, string> = z.string().regex(/^[A-Za-z0-9_-]{43}$/)

  static override invalid(): InvalidSecretToken {
    return new InvalidSecretToken()
  }

  /** A new one, of 32 random bytes. */
  static generate<C extends new(value: string) => SecretToken>(this: C): InstanceType<C> {
    return new this(Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')) as InstanceType<C>
  }

  /** Its SHA-256, in hex: what is kept of it. */
  hash(): string {
    return createHash('sha256').update(this.value).digest('hex')
  }

}
