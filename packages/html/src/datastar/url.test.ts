import { describe }     from 'bun:test'
import { expect }       from 'bun:test'
import { test }         from 'bun:test'
// --------------------------------------------------------
import { urlComponent } from './url'
import { urlLiteral }   from './url'

/** Every value a URL of an expression could be given to end its string, the expression, or its attribute. */
export const HOSTILE = ['x\')(alert(1))(\'', 'a"b', 'a\\b', '</script><script>alert(1)</script>', 'a\nb\r c', 'a`${b}`', 'a&amp;b', 'ñ 🐦', 'a\uD800b']

describe('urlLiteral', () => {
  test('a URL as a quoted string whose inside is only a URL\'s plain characters, whatever it holds', () => {
    for (const value of HOSTILE) {
      const literal = urlLiteral(`/contacts/${value}?input=${value}`)
      expect(literal, value).toMatch(/^'[A-Za-z0-9\-._/?=&%:,;@+]*'$/)
    }
  })

  test('a URL already escaped stays as it is; what it escapes is decoded back as it was', () => {
    expect(urlLiteral('/contacts/a%20b?input=%7B%7D&form')).toBe('\'/contacts/a%20b?input=%7B%7D&form\'')
    expect(decodeURIComponent(urlLiteral('/a\'b"c d').slice(1, -1))).toBe('/a\'b"c d')
  })
})

describe('urlComponent', () => {
  test('escapes what encodeURIComponent keeps and would end an expression\'s string', () => {
    expect(urlComponent('a\'()!*~b/c')).toBe('a%27%28%29%21%2A%7Eb%2Fc')
  })
})
