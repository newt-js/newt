/** @jsxImportSource @newt-js/html */
import { expect }    from 'bun:test'
import { test }      from 'bun:test'
// --------------------------------------------------------
import type { Bind } from '../controls/controls'
import { Select }    from '../controls/controls'
import { Field }     from './field'

/** A signal's path, as field() would give it from a schema. */
const at = (path: string) => path as Bind

test('a field is a text box by default, labelled, with the alert of the errors of the last name of its signal', async () => {
  const field = String(await <Field label="Nombre" bind={at('createContact.name')} />)
  const id = /<label for="(field-createContact-name-\w+)">/.exec(field)![1]!

  expect(field).toBe(`<div class="field"><label for="${id}">Nombre</label><input id="${id}" aria-describedby="${id}-error" class="input" type="text" data-bind="createContact.name"><p id="${id}-error" role="alert" data-error-for="name"><span></span></p></div>`)
})

test('given its control, a field labels it; with a hint, it says it below', async () => {
  const field = String(await <Field label="Tipo" bind={at('createContact.kind')} hint="Qué es"><Select bind={at('createContact.kind')} options={[['person', 'Persona']]} /></Field>)

  expect(field).toMatch(/<label for="(field-createContact-kind-\w+)">Tipo<\/label><select id="\1" aria-describedby="\1-error" class="select" data-bind="createContact.kind">/)
  expect(field).toContain('</select><p>Qué es</p><p id=')
  expect(field).toContain('data-error-for="kind"')
})
