import { z }               from 'zod'
// --------------------------------------------------------
import { ValidationError } from '../../errors/validation-error/validation-error'
import { Text }            from '../text/text'

const MAX_LENGTH = 100

export class InvalidSearchText extends ValidationError<{ max: number }> {
  readonly code = 'invalid_search_text'
  constructor(max: number) {
    super(`A search takes at most ${max} characters`, { max })
  }
}

/** What someone types in a search box: trimmed, at most 100 characters, and empty too. */
export class SearchText extends Text {

  declare private readonly isSearchText: true

  static override readonly rules: z.ZodType<string, string> = z.string().trim().max(MAX_LENGTH)

  static override invalid(): InvalidSearchText {
    return new InvalidSearchText(MAX_LENGTH)
  }

}
