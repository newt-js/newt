/** @jsxImportSource @newt-js/html */
import { expect } from 'bun:test'
import { test }   from 'bun:test'
// --------------------------------------------------------
import { Time }   from './time'

test('a time says when as a person reads it, with its ISO date for a machine', async () => {
  expect(String(await <Time at="2026-03-03T10:42:00.000Z" title="3 de marzo de 2026">hace 3 días</Time>))
    .toBe('<time class="ui-text" data-tone="muted" data-size="sm" datetime="2026-03-03T10:42:00.000Z" title="3 de marzo de 2026">hace 3 días</time>')
})
