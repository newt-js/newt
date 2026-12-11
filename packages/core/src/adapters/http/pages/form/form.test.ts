import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
import { z }                  from 'zod'
// --------------------------------------------------------
import { ValidationError }    from '../../../../domain/errors/validation-error/validation-error'
import { action }             from '../action/action'
import { actionServedAt }     from '../action/action'
import { definitionOfAction } from '../action/action'
import { Field }              from './form'
import { Form }               from './form'
import { errorEvents }        from './form'
import { errorsOf }           from './form'
import { fieldsOf }           from './form'

const Create = z.object({ kind: z.enum(['person', 'organization']), name: z.string().trim().min(1) })

class ContactArchived extends ValidationError {
  readonly code = 'contact_archived'
  constructor() {
    super('An archived contact is not renamed')
  }
}

describe('Form', () => {
  test('a form posts to its action through Datastar, with an id from its path and an alert of its own at its end', async () => {
    const create = action(Create, () => undefined)
    actionServedAt(definitionOfAction(create), '/_newt/actions/contacts/create-contact/createContact')

    expect((await Form({ action: create, class: 'form', children: 'fields' })).toString()).toBe(
      '<form class="form" id="form-contacts-create-contact-createContact" data-on:submit__prevent="@post(&#39;/_newt/actions/contacts/create-contact/createContact&#39;)">'
      + 'fields<p role="alert" data-error-for="_form"><span></span></p></form>',
    )
  })

  test('a field labels its control, gives it an id and its alert, and keeps an id the control has', async () => {
    const field = (await Field({ name: 'name', label: 'Nombre', children: Promise.resolve(new (await import('@newt-js/html')).Html('<input class="input" data-bind:name>')) })).toString()
    const id = /<label for="(field-name-\w+)">Nombre<\/label>/.exec(field)![1]!

    expect(field).toBe(`<div class="field"><label for="${id}">Nombre</label><input id="${id}" aria-describedby="${id}-error" class="input" data-bind:name><p id="${id}-error" role="alert" data-error-for="name"><span></span></p></div>`)
    const owned = (await Field({ name: 'name', label: 'Nombre', children: Promise.resolve(new (await import('@newt-js/html')).Html('<input id="mine">')) })).toString()
    expect(owned).toStartWith('<div class="field"><label for="mine">Nombre</label><input id="mine">')
  })
})

describe('the errors of a form', () => {
  test('each issue of a ZodError is the error of its field, the first one only; one of no field, of the form', () => {
    const refused = Create.extend({ name: z.string().min(3).max(4) }).refine(() => false, 'Never').safeParse({ kind: 'robot', name: '' })

    expect([...errorsOf(refused.error)!.keys()]).toEqual(['kind', 'name'])
    expect([...errorsOf(z.object({}).refine(() => false, 'Never').safeParse({}).error)!]).toEqual([['_form', 'Never']])
  })

  test('a ValidationError of a rule is the error of the whole form; any other error is no error of a form', () => {
    expect([...errorsOf(new ContactArchived())!]).toEqual([['_form', 'An archived contact is not renamed']])
    expect(errorsOf(new Error('a bug'))).toBeUndefined()
  })

  test('its events fill the alerts that have an error, escaped, and empty all the others of the form', async () => {
    const events = await errorEvents('form-x', fieldsOf(Create), new Map([['name', 'Too <short>']]))

    expect(events).toEqual([
      'event: datastar-patch-elements\ndata: selector #form-x [data-error-for="kind"]\ndata: mode inner\ndata: elements <span></span>\n\n',
      'event: datastar-patch-elements\ndata: selector #form-x [data-error-for="name"]\ndata: mode inner\ndata: elements <span>Too &lt;short&gt;</span>\n\n',
      'event: datastar-patch-elements\ndata: selector #form-x [data-error-for="_form"]\ndata: mode inner\ndata: elements <span></span>\n\n',
    ])
  })
})
