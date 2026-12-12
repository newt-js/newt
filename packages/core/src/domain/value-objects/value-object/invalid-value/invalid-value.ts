import { ValidationError } from '../../../errors/validation-error/validation-error'

export class InvalidValue extends ValidationError<{ type: string }> {
  readonly code = 'invalid_value'
  constructor(type: string, value: unknown) {
    super(`'${String(value)}' is not a valid ${type}`, { type })
  }
}
