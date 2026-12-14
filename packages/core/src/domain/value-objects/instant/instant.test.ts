import { describe } from 'bun:test'
import { expect }   from 'bun:test'
import { test }     from 'bun:test'
// --------------------------------------------------------
import { Instant }  from './instant'

describe('Instant', () => {
  test('is a moment in ISO 8601 and UTC', () => {
    const at = new Instant('2026-12-31T23:59:59.000Z')

    expect(at.toDate().getTime()).toBe(Date.UTC(2026, 11, 31, 23, 59, 59))
    expect(at.isBefore(new Instant('2027-01-01T00:00:00.000Z'))).toBe(true)
    expect(() => new Instant('2026-12-31')).toThrow(expect.objectContaining({ code: 'invalid_value' }))
  })
})
