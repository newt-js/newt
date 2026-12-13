import { describe }          from 'bun:test'
import { expect }            from 'bun:test'
import { test }              from 'bun:test'
// --------------------------------------------------------
import { ValidationError }   from '../../errors/validation-error/validation-error'
import { InvalidSearchText } from './search-text'
import { SearchText }        from './search-text'

describe('SearchText', () => {
  test('is what someone typed, trimmed, maybe nothing', () => {
    expect(new SearchText('  plan the launch ').value).toBe('plan the launch')
    expect(new SearchText('').isEmpty()).toBe(true)
  })

  test('refuses more than 100 characters, with a validation error', () => {
    expect(() => new SearchText('x'.repeat(101))).toThrow(expect.objectContaining({ code: 'invalid_search_text', kind: 'validation' }))
  })
})

describe('InvalidSearchText', () => {
  test('is a validation error that says what was wrong', () => {
    const error = new InvalidSearchText(100)

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.code).toBe('invalid_search_text')
    expect(error.message).toBe('A search takes at most 100 characters')
    expect(error.params).toEqual({ max: 100 })
  })
})
