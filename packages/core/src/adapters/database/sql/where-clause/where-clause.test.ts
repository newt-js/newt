import { describe }        from 'bun:test'
import { expect }          from 'bun:test'
import { test }            from 'bun:test'
// --------------------------------------------------------
import { criteriaTree }    from '../../../../domain/criteria/criteria-tree/criteria-tree'
import type { Condition }  from '../../../../domain/criteria/criteria/condition'
import type { Criteria }   from '../../../../domain/criteria/criteria/criteria'
import type { SqlDialect } from '../sql-dialect/sql-dialect'
import { whereClause }     from './where-clause'

const dialect = {
  param: (n: number) => `$${n}`,
  quote: (name: string) => `"${name}"`,
  always: 'TRUE',
  never: 'FALSE',
  distinct: (column: string, param: string) => `${column} IS DISTINCT FROM ${param}`,
  ieq: (column: string, next: () => string) => `lower(${column}) = lower(${next()})`,
  icontains: (column: string, next: () => string) => `instr(lower(${column}), lower(${next()})) > 0`,
} as SqlDialect

type Row = { name: string | null, size: number, workspaceId: string }

const snake = { column: (field: string) => field.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`), value: (_: string, operand: unknown) => operand }

const where = (criteria: Criteria<Row>) => {
  const params: unknown[] = []
  const sql = whereClause(criteriaTree(criteria), dialect, snake, params)
  return { sql, params }
}

const on = (condition: Condition<unknown>, context = snake) => {
  const params: unknown[] = []
  const sql = whereClause({ kind: 'field', field: 'n', condition }, dialect, context, params)
  return { sql, params }
}

describe('whereClause', () => {
  test('says each condition of a field, its values as parameters, its column in snake case', () => {
    expect(where({ size: { gte: 2, lt: 5 }, workspaceId: 'w1' })).toEqual({ sql: '(("size" >= $1 AND "size" < $2) AND "workspace_id" = $3)', params: [2, 5, 'w1'] })
  })

  test('the column and the value come from the context', () => {
    const encoding = { column: () => 'kept_as', value: (field: string, operand: unknown) => `${field}:${String(operand)}` }

    expect(on({ eq: 'a' }, encoding)).toEqual({ sql: '"kept_as" = $1', params: ['n:a'] })
  })

  test('asks null with IS, and a difference that counts null as a value', () => {
    expect(where({ name: null })).toEqual({ sql: '"name" IS NULL', params: [] })
    expect(where({ name: { ne: null } })).toEqual({ sql: '"name" IS NOT NULL', params: [] })
    expect(where({ name: { ne: 'a' } })).toEqual({ sql: '"name" IS DISTINCT FROM $1', params: ['a'] })
  })

  test('a list with null asks for null beside it, and an empty one for nothing', () => {
    expect(where({ name: { in: ['a', null] } })).toEqual({ sql: '("name" IN ($1) OR "name" IS NULL)', params: ['a'] })
    expect(where({ name: { in: [] } })).toEqual({ sql: 'FALSE', params: [] })
  })

  test('joins with and and or, and asks nothing of no criteria', () => {
    expect(where({})).toEqual({ sql: 'TRUE', params: [] })
    expect(where({ or: [{ size: 1 }, { size: 2 }] })).toEqual({ sql: '("size" = $1 OR "size" = $2)', params: [1, 2] })
    expect(where({ or: [] })).toEqual({ sql: 'FALSE', params: [] })
  })

  test('ieq and icontains go through the dialect, and on anything but text match nothing', () => {
    expect(where({ name: { ieq: 'Ana' } })).toEqual({ sql: 'lower("name") = lower($1)', params: ['Ana'] })
    expect(on({ icontains: 'an' })).toEqual({ sql: 'instr(lower("n"), lower($1)) > 0', params: ['an'] })
    expect(on({ ieq: 3 } as never)).toEqual({ sql: 'FALSE', params: [] })
    expect(on({ icontains: 3 } as never)).toEqual({ sql: 'FALSE', params: [] })
  })

  test('a text with a NUL, which no column holds, equals nothing, and as a bound compares with the text before it', () => {
    expect(where({ name: 'a\u0000b' })).toEqual({ sql: 'FALSE', params: [] })
    expect(where({ name: { ne: 'a\u0000b' } })).toEqual({ sql: 'TRUE', params: [] })
    expect(on({ ieq: 'a\u0000b' })).toEqual({ sql: 'FALSE', params: [] })
    expect(on({ icontains: 'a\u0000' })).toEqual({ sql: 'FALSE', params: [] })
    expect(on({ in: ['a', 'b\u0000', null] })).toEqual({ sql: '("n" IN ($1) OR "n" IS NULL)', params: ['a'] })
    expect(on({ gt: 'ab\u0000', gte: 'cd\u0000', lt: 'ef\u0000', lte: 'gh\u0000' })).toEqual({ sql: '("n" > $1 AND "n" > $2 AND "n" <= $3 AND "n" <= $4)', params: ['ab', 'cd', 'ef', 'gh'] })
  })

  test('an unknown operator is refused, naming it and its field', () => {
    expect(() => on({ near: 1 } as never)).toThrow("Unknown operator 'near' on 'n'")
  })
})
