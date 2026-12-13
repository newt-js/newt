import { describe }        from 'bun:test'
import { expect }          from 'bun:test'
import { test }            from 'bun:test'
// --------------------------------------------------------
import { ValidationError } from '../../errors/validation-error/validation-error'
import { Email }           from './email'
import { InvalidEmail }    from './email'

const atMost = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(57)}.dev`

describe('Email', () => {
  test('is kept trimmed and in lower case: one address, whatever was typed', () => {
    expect(new Email('  Lucia@Acme.dev ').value).toBe('lucia@acme.dev')
    expect(new Email('lucia@acme.dev').domain).toBe('acme.dev')
  })

  test('refuses what is not an address, naming it as it was typed', () => {
    expect(() => new Email(' Lucia ')).toThrow(InvalidEmail)
    expect(() => new Email(' Lucia ')).toThrow("' Lucia ' is not a valid email")

    const error = new InvalidEmail('x')
    expect(error.kind).toBe('validation')
    expect(error.code).toBe('invalid_email')
  })

  test('takes up to 254 characters, the longest an address can be', () => {
    expect(atMost).toHaveLength(254)
    expect(new Email(atMost).value).toBe(atMost)
    expect(() => new Email(`${atMost}x`)).toThrow(InvalidEmail)
  })

  test('its schema makes one as new does: trimmed and in lower case', () => {
    expect(Email.schema().parse(' Lucia@Acme.dev ').value).toBe('lucia@acme.dev')
    expect(Email.schema().safeParse('lucia').success).toBe(false)
  })
})

describe('InvalidEmail', () => {
  test('is a validation error that says what was wrong', () => {
    const error = new InvalidEmail(' Lucia ')

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.code).toBe('invalid_email')
    expect(error.message).toBe("' Lucia ' is not a valid email")
    expect(error.params).toEqual({ email: ' Lucia ' })
  })
})
