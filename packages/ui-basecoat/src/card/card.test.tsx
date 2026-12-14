/** @jsxImportSource @newt-js/html */
import { expect } from 'bun:test'
import { test }   from 'bun:test'
// --------------------------------------------------------
import { Card }   from './card'

test('a card has a header only with a title, a description or actions; its actions at the end of the header', async () => {
  expect(String(await <Card>a</Card>)).toBe('<div class="card"><section>a</section></div>')
  expect(String(await <Card title="Contactos" description="Todos" actions="+" footer="f">a</Card>))
    .toBe('<div class="card"><header><h2>Contactos</h2><p>Todos</p><div class="card-action">+</div></header><section>a</section><footer>f</footer></div>')
})
