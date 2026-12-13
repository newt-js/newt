import { expect } from 'bun:test'
import { test }   from 'bun:test'
// --------------------------------------------------------
import { linted } from './lint-fixes'

const SEPARATOR = '// --------------------------------------------------------'

test('one name a line, packages first, aligned at from', () => {
  const text = "import { z } from 'zod'\nimport { b, type A } from './b'\nimport { join } from 'node:path'\n\nexport const x = 1\n"
  expect(linted('a.ts', text)).toBe([
    "import { join }   from 'node:path'",
    "import { z }      from 'zod'",
    SEPARATOR,
    "import type { A } from './b'",
    "import { b }      from './b'",
    '',
    'export const x = 1',
    '',
  ].join('\n'))
})

test('the farthest file first, then exports', () => {
  const text = "import type { T } from './t'\nimport { u } from '../u'\nexport type { V } from './v'\n"
  expect(linted('a.ts', text)).toBe([
    "import { u }      from '../u'",
    "import type { T } from './t'",
    SEPARATOR,
    "export type { V } from './v'",
    '',
  ].join('\n'))
})

test('leaves what the lint would not fix', () => {
  const star = "import * as fs from 'node:fs'\nimport { a } from './a'\n"
  const commented = "import { b } from './b'\n// why\nimport { a } from './a'\n"
  const scattered = "import { b } from './b'\nconst c = 1\nimport { a } from './a'\n"
  expect(linted('a.ts', star)).toBe(star)
  expect(linted('a.ts', commented)).toBe(commented)
  expect(linted('a.ts', scattered)).toBe(scattered)
})

test('a blank line inside a class at each end', () => {
  expect(linted('a.ts', 'export class A {\n  b = 1\n}\n')).toBe('export class A {\n\n  b = 1\n\n}\n')
  expect(linted('a.ts', 'class A {\n\n\n  b = 1\n\n\n}\n')).toBe('class A {\n\n  b = 1\n\n}\n')
})

test('an inner class too, and a class on one line left as it is', () => {
  const text = 'function f() {\n  return class {\n    b = 1\n  }\n}\nclass C { d = 1 }\nclass E {}\n'
  expect(linted('a.ts', text)).toBe('function f() {\n  return class {\n\n    b = 1\n\n  }\n}\nclass C { d = 1 }\nclass E {}\n')
})
