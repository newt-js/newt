/** @jsxImportSource @newt-js/html */
import { expect } from 'bun:test'
import { test }   from 'bun:test'
// --------------------------------------------------------
import { Dialog } from './dialog'
import { dialog } from './dialog'

test('a dialog is opened and closed by its signal, declared in the value so a name in camelCase keeps its case', async () => {
  const renaming = dialog('renamingContact')
  const painted = String(await <Dialog of={renaming} title="Renombrar" description="Su nombre" closeLabel="Cerrar">x</Dialog>)

  expect(renaming.open).toBe('$renamingContact = true')
  expect(painted).toContain('data-signals__ifmissing="{&quot;renamingContact&quot;:false}"')
  expect(painted).toContain('data-effect="$renamingContact ? (el.open || el.showModal()) : (el.open &amp;&amp; el.close())"')
  expect(painted).toContain('data-on:close="$renamingContact = false"')
  expect(painted).toContain('<header><h2 id="dialog-renamingContact-title">Renombrar</h2><p>Su nombre</p></header><section>x</section>')
  expect(painted).toContain('<button type="button" aria-label="Cerrar" data-on:click="$renamingContact = false">×</button>')
})

test('a dialog\'s signal is a name in camelCase, without its $', () => {
  expect(() => dialog('$open')).toThrow('its signal is named in camelCase')
  expect(() => dialog('creating-contact')).toThrow('its signal is named in camelCase')
})
