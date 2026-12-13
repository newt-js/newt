/** @jsxImportSource @newt-js/html */
import { expect }   from 'bun:test'
import { test }     from 'bun:test'
// --------------------------------------------------------
import { Document } from './document'

test('a document is a whole page: its doctype, its language, its head and its body', async () => {
  const page = (await <Document lang="es" title="Contablio" datastar="/d.js" live="/contacts?newt-live"><main>hola</main></Document>).toString()

  expect(page).toStartWith('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">')
  expect(page).toContain('<title>Contablio</title>')
  expect(page).toContain('data-init="@get(&#39;/contacts?newt-live&#39;, { openWhenHidden: true })"')
  expect(page).toEndWith('</head><body><main>hola</main></body></html>')
})
