import { describe }     from 'bun:test'
import { expect }       from 'bun:test'
import { test }         from 'bun:test'
// --------------------------------------------------------
import { allOf }        from '../criteria/criteria'
import { criteriaTree } from './criteria-tree'

describe('criteriaTree', () => {
  test('one field is that field, a value its equality', () => {
    expect(criteriaTree({ name: 'Acme' })).toEqual({ kind: 'field', field: 'name', condition: { eq: 'Acme' } })
  })

  test('several fields are all of them; and and or nest', () => {
    expect(criteriaTree<Record<string, unknown>>({ a: 1, or: [{ b: { lt: 2 } }, { and: [{ c: null }] }] })).toEqual({
      kind: 'all',
      of: [
        { kind: 'field', field: 'a', condition: { eq: 1 } },
        { kind: 'any', of: [{ kind: 'field', field: 'b', condition: { lt: 2 } }, { kind: 'all', of: [{ kind: 'field', field: 'c', condition: { eq: null } }] }] },
      ],
    })
  })

  test('leaves out what is undefined, down to each operator', () => {
    expect(criteriaTree<Record<string, unknown>>({ a: undefined, b: { gt: undefined, lt: 3 }, c: { gt: undefined } })).toEqual({ kind: 'field', field: 'b', condition: { lt: 3 } })
    expect(criteriaTree()).toEqual({ kind: 'all', of: [] })
  })

  test('an empty condition is no condition, as one whose operators are all undefined', () => {
    expect(criteriaTree<Record<string, unknown>>({ a: {}, b: 2 })).toEqual({ kind: 'field', field: 'b', condition: { eq: 2 } })
  })

  test('only a plain object of operators is a condition: a list, an object of a class or one with other keys is a value to equal', () => {
    const day = new Date()
    expect(criteriaTree<Record<string, unknown>>({ a: [1] })).toEqual({ kind: 'field', field: 'a', condition: { eq: [1] } })
    expect(criteriaTree<Record<string, unknown>>({ a: day })).toEqual({ kind: 'field', field: 'a', condition: { eq: day } })
    expect(criteriaTree<Record<string, unknown>>({ a: { lt: 1, label: 'x' } })).toEqual({ kind: 'field', field: 'a', condition: { eq: { lt: 1, label: 'x' } } })
  })
})

describe('allOf', () => {
  test('asks both', () => {
    expect(allOf<{ a: number }>({ a: 1 }, { a: { lt: 5 } })).toEqual({ and: [{ a: 1 }, { a: { lt: 5 } }] })
  })
})
