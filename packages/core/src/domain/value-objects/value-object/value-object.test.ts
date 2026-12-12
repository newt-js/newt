import { describe }        from 'bun:test'
import { expect }          from 'bun:test'
import { test }            from 'bun:test'
import { z }               from 'zod'
// --------------------------------------------------------
import { ValidationError } from '../../errors/validation-error/validation-error'
import { Text }            from '../text/text'
import { Uuid }            from '../uuid/uuid'

class InvalidCode extends ValidationError<{ code: string }> {
  readonly code = 'invalid_code'
  constructor(code: string) {
    super(`'${code}' is no code`, { code })
  }
}

class Code extends Text {
  declare private readonly isCode: true
  static override readonly rules = z.string().trim().toUpperCase().length(3)
  static override invalid(value: unknown): InvalidCode {
    return new InvalidCode(String(value))
  }

  isVowel(): boolean {
    return /^[AEIOU]/.test(this.value)
  }
}

class OrderId extends Uuid {
  declare private readonly isOrderId: true
}

class UserId extends Uuid {
  declare private readonly isUserId: true
}

describe('ValueObject', () => {
  test('holds what its rules make of what it is given, and the logic of it', () => {
    const code = new Code(' abc ')

    expect(code.value).toBe('ABC')
    expect(code.isVowel()).toBe(true)
    expect(code.length).toBe(3)
    expect(`${code}`).toBe('ABC')
    expect(JSON.stringify({ code })).toBe('{"code":"ABC"}')
  })

  test('throws its error with what was given when its rules refuse it', () => {
    expect(() => new Code('abcd')).toThrow(expect.objectContaining({ code: 'invalid_code', params: { code: 'abcd' } }))
  })

  test('is all its parent is: an OrderId is a Uuid, of its own class', () => {
    const id = OrderId.generate()

    expect(id).toBeInstanceOf(OrderId)
    expect(id).toBeInstanceOf(Uuid)
    expect(() => new OrderId('order-1')).toThrow(expect.objectContaining({ code: 'invalid_uuid', params: { type: 'OrderId' } }))
  })

  test('equals the same value of the same class only', () => {
    const id = OrderId.generate()

    expect(id.equals(new OrderId(id.value))).toBe(true)
    expect(id.equals(OrderId.generate())).toBe(false)
    expect(id.equals(new UserId(id.value))).toBe(false)
    expect(id.equals(null)).toBe(false)
  })

  test('is its own type: an OrderId is no UserId to the compiler', () => {
    // @ts-expect-error a UserId is no OrderId
    const order: OrderId = new UserId(Bun.randomUUIDv7())

    expect(order).toBeInstanceOf(UserId)
  })

  test('its schema makes one of its value, takes one as it is, and gives back its value encoded', () => {
    const schema = z.object({ id: OrderId.schema() })
    const id = OrderId.generate()

    expect(schema.parse({ id: id.value }).id).toEqual(id)
    expect(schema.parse({ id }).id).toBe(id)
    expect(z.encode(schema, { id })).toEqual({ id: id.value })
    expect(schema.safeParse({ id: 'order-1' }).success).toBe(false)
    expect(OrderId.schema()).toBe(OrderId.schema())
  })
})
