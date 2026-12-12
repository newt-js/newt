import { describe } from 'bun:test'
import { expect }   from 'bun:test'
import { test }     from 'bun:test'
// --------------------------------------------------------
import { Uuid }     from '../uuid/uuid'
import { plain }    from './plain'

describe('plain', () => {
  test('gives each value object its value, at any depth, and keeps the rest', () => {
    const id = Uuid.generate()

    expect(plain({ id, ids: [id], deep: { id }, name: 'a', none: null }) as object).toEqual({ id: id.value, ids: [id.value], deep: { id: id.value }, name: 'a', none: null })
  })
})
