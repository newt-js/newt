import { describe } from 'bun:test'
import { expect }   from 'bun:test'
import { test }     from 'bun:test'
// --------------------------------------------------------
import { Day }      from './day'

class OrderDate extends Day {
  declare private readonly isOrderDate: true

  isLate(today: Day): boolean {
    return this.isBefore(today)
  }
}

describe('Day', () => {
  test('is a day of the calendar, and nothing else', () => {
    expect(new Day('2026-12-31').value).toBe('2026-12-31')
    expect(() => new Day('2026-02-30')).toThrow(expect.objectContaining({ code: 'invalid_value' }))
    expect(() => new Day('31/12/2026')).toThrow()
  })

  test('a subclass is all a day is, and its own logic', () => {
    const date = new OrderDate('2026-12-30')

    expect(date.isLate(new Day('2026-12-31'))).toBe(true)
    expect(date.addDays(2)).toEqual(new OrderDate('2027-01-01'))
    expect(date.addDays(-30).value).toBe('2026-11-30')
    expect(OrderDate.today()).toBeInstanceOf(OrderDate)
  })
})
