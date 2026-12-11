/** @jsxImportSource @newt-js/html */
import { expect } from 'bun:test'
import { test }   from 'bun:test'
// --------------------------------------------------------
import { Badge }  from '../badge/badge'
import { Button } from './button'

test('a button is a plain button by default; its variant and size are the kit\'s words, not classes', async () => {
  expect(String(await <Button>Crear</Button>)).toBe('<button type="button" class="btn">Crear</button>')
  expect(String(await <Button variant="ghost" size="sm" type="submit" label="Archivar" data-on:click="@post('/a')">×</Button>))
    .toBe('<button type="submit" class="btn" data-variant="ghost" data-size="sm" aria-label="Archivar" data-on:click="@post(&#39;/a&#39;)">×</button>')
})

test('a badge is secondary unless it says otherwise', async () => {
  expect(String(await <Badge>Persona</Badge>)).toBe('<span class="badge" data-variant="secondary">Persona</span>')
  expect(String(await <Badge variant="primary">Nuevo</Badge>)).toBe('<span class="badge">Nuevo</span>')
})
