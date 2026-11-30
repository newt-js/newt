import { ValidationError } from '@newt-js/core'

export class InvalidApplicationRegistration
  extends ValidationError<{ value: string }> {

  readonly code = 'application.invalid_application_registration'

  constructor(value: string) {
    super(`'${value}' is not a valid application registration`, { value })
  }

}
