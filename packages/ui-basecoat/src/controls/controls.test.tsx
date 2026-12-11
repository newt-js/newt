/** @jsxImportSource @newt-js/html */
import { expect } from 'bun:test'
import { test }   from 'bun:test'
// --------------------------------------------------------
import { Input }  from './controls'
import { Select } from './controls'
import { Switch } from './controls'

test('a control binds its signal in the value of data-bind, where HTML keeps its case', async () => {
  expect(String(await <Input bind="renameContact.newName" />)).toBe('<input class="input" type="text" data-bind="renameContact.newName">')
  expect(String(await <Input type="search" bind="search" placeholder="Buscar" label="Buscar contactos" />))
    .toBe('<input class="input" type="search" data-bind="search" placeholder="Buscar" aria-label="Buscar contactos">')
  expect(String(await <Select bind="createContact.kind" options={[['person', 'Persona'], ['organization', 'Organización']]} />))
    .toBe('<select class="select" data-bind="createContact.kind"><option value="person">Persona</option><option value="organization">Organización</option></select>')
  expect(String(await <Switch bind="archived" label="Ver archivados" />))
    .toBe('<label class="label"><input class="input" type="checkbox" role="switch" data-bind="archived">Ver archivados</label>')
})
