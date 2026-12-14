/** @jsxImportSource @newt-js/html */
import { expect } from 'bun:test'
import { test }   from 'bun:test'
// --------------------------------------------------------
import { Link }   from './link'

test('a link goes where it says, as text or as the way back', async () => {
  expect(String(await <Link href="/contacts/c-1">Ana &lt;b&gt;</Link>)).toBe('<a class="ui-link" href="/contacts/c-1">Ana &lt;b&gt;</a>')
  expect(String(await <Link href="/contacts" variant="back">Contactos</Link>)).toBe('<a class="ui-link" href="/contacts" data-variant="back">← Contactos</a>')
})
