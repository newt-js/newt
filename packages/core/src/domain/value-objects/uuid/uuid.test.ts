import { describe }        from 'bun:test'
import { expect }          from 'bun:test'
import { test }            from 'bun:test'
// --------------------------------------------------------
import { ValidationError } from '../../errors/validation-error/validation-error'
import { InvalidUuid }     from './uuid'
import { Uuid }            from './uuid'

describe('Uuid', () => {
  test('takes a UUID v7, the id an entity is given', () => {
    const id = Bun.randomUUIDv7()
    expect(new Uuid(id).value).toBe(id)
  })

  test('refuses anything else with a validation error that names its class', () => {
    for (const value of ['', 'board-1', crypto.randomUUID()]) {
      expect(() => new Uuid(value)).toThrow(expect.objectContaining({ code: 'invalid_uuid', kind: 'validation', params: { type: 'Uuid' } }))
    }
  })

  test('generate makes a new one, of the class it is called on', () => {
    const id = Uuid.generate()

    expect(new Uuid(id.value)).toEqual(id)
    expect(Uuid.generate().equals(id)).toBe(false)
  })
})

describe('InvalidUuid', () => {
  test('is a validation error that says what was wrong', () => {
    const error = new InvalidUuid('BoardId')

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.code).toBe('invalid_uuid')
    expect(error.message).toBe('That is not a valid BoardId')
    expect(error.params).toEqual({ type: 'BoardId' })
  })
})
