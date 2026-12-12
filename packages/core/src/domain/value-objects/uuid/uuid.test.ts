import { describe } from 'bun:test'
import { expect }   from 'bun:test'
import { test }     from 'bun:test'
// --------------------------------------------------------
import { Uuid }     from './uuid'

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
