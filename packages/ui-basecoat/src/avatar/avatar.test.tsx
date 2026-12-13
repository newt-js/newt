/** @jsxImportSource @newt-js/html */
import { expect }     from 'bun:test'
import { test }       from 'bun:test'
// --------------------------------------------------------
import { Avatar }     from './avatar'
import { initialsOf } from './avatar'
import { toneOf }     from './avatar'

test('an avatar paints the initials of the first two words, in a tone that is always the same for the same name', async () => {
  expect(initialsOf('Ana García López')).toBe('AG')
  expect(initialsOf('  acme  ')).toBe('A')
  expect(initialsOf('Contacto 012')).toBe('C')
  expect(initialsOf('Íñigo ¡Óscar!')).toBe('ÍÓ')
  expect(initialsOf('— & —')).toBe('')
  expect(toneOf('Ana García')).toBe(toneOf(' ana garcía '))
  expect(new Set(['Ana', 'Luis', 'Marta', 'Pau', 'Acme', 'Contablio'].map(toneOf)).size).toBeGreaterThan(2)

  expect(String(await <Avatar name="Ana <García>" />)).toBe(`<span class="ui-avatar" data-tone="${toneOf('Ana <García>')}" aria-hidden="true">AG</span>`)
})
