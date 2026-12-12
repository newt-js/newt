import { z }                 from 'zod'
// --------------------------------------------------------
import { Text }              from '../text/text'
import { InvalidSearchText } from './invalid-search-text/invalid-search-text'

const MAX_LENGTH = 100

/** What someone types in a search box: trimmed, at most 100 characters, and empty too. */
export class SearchText extends Text {

  declare private readonly isSearchText: true

  static override readonly rules: z.ZodType<string, string> = z.string().trim().max(MAX_LENGTH)

  static override invalid(): InvalidSearchText {
    return new InvalidSearchText(MAX_LENGTH)
  }

}
