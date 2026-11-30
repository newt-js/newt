import { ValidationError } from '@newt-js/core'

export class InvalidHomeUrl extends ValidationError<{ value: string }> {

  readonly code = 'application.invalid_home_url'

  constructor(value: string) {
    super(`'${value}' is not a valid home url`, { value })
  }

}
