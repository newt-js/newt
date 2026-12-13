import { describe }        from 'bun:test'
import { expect }          from 'bun:test'
import { test }            from 'bun:test'
import { z }               from 'zod'
// --------------------------------------------------------
import { ValidationError } from '../../errors/validation-error/validation-error'
import { InvalidKey }      from './key'
import { Key }             from './key'

class ProductKey extends Key {
  declare private readonly isProductKey: true
  static override readonly rules = z.string().regex(/^[a-z][a-z0-9-]*$/)
}

describe('Key', () => {
  test('takes 1 to 200 letters, digits, ., _, : or -', () => {
    expect(new Key('cooper-web:1').value).toBe('cooper-web:1')
    expect(() => new Key('x'.repeat(201))).toThrow(expect.objectContaining({ code: 'invalid_key' }))
  })

  test('a subclass narrows it to its own pattern, and its error names it', () => {
    expect(new ProductKey('cooper').value).toBe('cooper')
    for (const value of ['', 'Cooper', 'a b']) {
      expect(() => new ProductKey(value)).toThrow(expect.objectContaining({ code: 'invalid_key', kind: 'validation', params: { type: 'ProductKey' } }))
    }
  })
})

describe('InvalidKey', () => {
  test('is a validation error that says what was wrong', () => {
    const error = new InvalidKey('BoardId')

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.code).toBe('invalid_key')
    expect(error.message).toBe('That is not a valid BoardId')
    expect(error.params).toEqual({ type: 'BoardId' })
  })
})
