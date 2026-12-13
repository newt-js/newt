/** @jsxImportSource @newt-js/html */
import { expect }    from 'bun:test'
import { test }      from 'bun:test'
// --------------------------------------------------------
import type { Bind } from './controls'
import { Input }     from './controls'
import { Select }    from './controls'
import { Switch }    from './controls'

/** A signal's path, as field() would give it from a schema. */
const at = (path: string) => path as Bind

test('a control binds its signal in the value of data-bind, where HTML keeps its case', async () => {
  expect(String(await <Input bind={at('renameContact.newName')} />)).toBe('<input class="input" type="text" data-bind="renameContact.newName">')
  expect(String(await <Input type="search" bind={at('search')} placeholder="Buscar" label="Buscar contactos" />))
    .toBe('<input class="input" type="search" data-bind="search" placeholder="Buscar" aria-label="Buscar contactos">')
  expect(String(await <Select bind={at('createContact.kind')} options={[['person', 'Persona'], ['organization', 'Organización']]} />))
    .toBe('<select class="select" data-bind="createContact.kind"><option value="person">Persona</option><option value="organization">Organización</option></select>')
  expect(String(await <Switch bind={at('archived')} label="Ver archivados" />))
    .toBe('<label class="label"><input class="input" type="checkbox" role="switch" data-bind="archived">Ver archivados</label>')
})

test('an input with a shortcut takes the cursor as ⌘ or Ctrl and its key are pressed anywhere in the page', async () => {
  expect(String(await <Input type="search" bind={at('search')} shortcut="k" />)).toBe([
    '<input class="input" type="search" data-bind="search" aria-keyshortcuts="Meta+K" ',
    'data-on:keydown__window="(evt.metaKey || evt.ctrlKey) &amp;&amp; (evt.key.toLowerCase() === &quot;k&quot; || evt.code === &quot;KeyK&quot;) &amp;&amp; (evt.preventDefault(), el.focus())">',
  ].join(''))
})
