import { expect }     from 'bun:test'
import { test }       from 'bun:test'
// --------------------------------------------------------
import { fittedCall } from './code'
import { quoted }     from './code'

test('a call that fits stays on one line', () => {
  expect(fittedCall('  ', 'define', ["'a'", 'b'])).toBe("  define('a', b)")
})

test('a call that does not fit puts each argument on a line of its own', () => {
  const head = 'export const PriceChangeRequested_Created = defineThing'
  expect(fittedCall('', head, ["'priceChangeRequested.created'", 'PriceChangeRequestedSchema'])).toBe(
    `${head}(\n  'priceChangeRequested.created',\n  PriceChangeRequestedSchema,\n)`,
  )
})

test('keeps what follows the call after its closing parenthesis', () => {
  expect(fittedCall('    ', 'this.x = base.schedules.define', [`'${'a'.repeat(40)}'`, "'0 3 * * *'"], ';')).toEndWith('\n    );')
})

test('a literal that evaluates back to the text, whatever it holds', () => {
  for (const text of ["it's", 'a\\b', "x'+String(console.log('PWN'))+'", 'two\nlines', '${x}']) {
    expect(new Function(`return ${quoted(text)}`)()).toBe(text)
  }
})
