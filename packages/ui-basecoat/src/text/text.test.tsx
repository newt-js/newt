/** @jsxImportSource @newt-js/html */
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
// --------------------------------------------------------
import { Heading }        from './text'
import { Text }           from './text'
import { VisuallyHidden } from './text'

test('a heading is of its level, a text a paragraph or a piece of a line, and a hidden text only for screen readers', async () => {
  expect(String(await <Heading level={1}>Contactos</Heading>)).toBe('<h1 class="ui-heading" data-level="1">Contactos</h1>')
  expect(String(await <Text tone="muted" size="sm">hace 3 días</Text>)).toBe('<p class="ui-text" data-tone="muted" data-size="sm">hace 3 días</p>')
  expect(String(await <Text inline weight="strong">Ana</Text>)).toBe('<span class="ui-text" data-weight="strong">Ana</span>')
  expect(String(await <VisuallyHidden>Acciones</VisuallyHidden>)).toBe('<span class="ui-visually-hidden">Acciones</span>')
})
