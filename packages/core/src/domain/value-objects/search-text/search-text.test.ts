import { describe }   from 'bun:test'
import { expect }     from 'bun:test'
import { test }       from 'bun:test'
// --------------------------------------------------------
import { SearchText } from './search-text'

describe('SearchText', () => {
  test('is what someone typed, trimmed, maybe nothing', () => {
    expect(new SearchText('  plan the launch ').value).toBe('plan the launch')
    expect(new SearchText('').isEmpty()).toBe(true)
  })

  test('refuses more than 100 characters, with a validation error', () => {
    expect(() => new SearchText('x'.repeat(101))).toThrow(expect.objectContaining({ code: 'invalid_search_text', kind: 'validation' }))
  })
})
