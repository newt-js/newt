import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
// --------------------------------------------------------
import { ValidationError }    from '../../errors/validation-error/validation-error'
import { InvalidSecretToken } from './secret-token'
import { SecretToken }        from './secret-token'

describe('SecretToken', () => {
  test('is 32 random bytes in base64url, a new one each time', () => {
    const token = SecretToken.generate()

    expect(token.value).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(SecretToken.generate().equals(token)).toBe(false)
  })

  test('takes back only what it could have generated', () => {
    const token = SecretToken.generate()

    expect(new SecretToken(token.value)).toEqual(token)
    expect(() => new SecretToken('short')).toThrow(InvalidSecretToken)
    expect(() => new SecretToken(`${token.value}A`)).toThrow()
    expect(() => new SecretToken(` ${token.value}`)).toThrow()
    for (const char of ['+', '/', '.', '=']) {
      expect(() => new SecretToken(`${'A'.repeat(42)}${char}`)).toThrow()
    }
  })

  test('one it refuses is a validation error that never repeats what was sent', () => {
    const refused = (() => {
      try {
        new SecretToken('leaked-guess')
      } catch (error) {
        return error as InvalidSecretToken
      }
    })()!

    expect(refused).toMatchObject({ kind: 'validation', code: 'invalid_secret_token' })
    expect(refused.message).not.toContain('leaked-guess')
  })

  test('hashes with SHA-256: stored hashes depend on it never changing', () => {
    expect(new SecretToken('A'.repeat(43)).hash()).toBe('0f007385b6f9d4b7eeb2748605afe1a984a0a3bfa3f014d09e2a784ce9e5cd1a')
  })
})

describe('InvalidSecretToken', () => {
  test('is a validation error that says what was wrong', () => {
    const error = new InvalidSecretToken()

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.code).toBe('invalid_secret_token')
    expect(error.message).toBe('The token is not valid')
    expect(error.params).toEqual({})
  })
})
