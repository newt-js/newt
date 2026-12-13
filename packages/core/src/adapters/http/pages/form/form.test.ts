import { describe }          from 'bun:test'
import { expect }            from 'bun:test'
import { test }              from 'bun:test'
import { z }                 from 'zod'
// --------------------------------------------------------
import { ConflictError }     from '../../../../domain/errors/errors'
import { UnauthorizedError } from '../../../../domain/errors/errors'
import { ValidationError }   from '../../../../domain/errors/errors'
import { action }            from '../action/action'
import { pagesAt }           from '../pages-at/pages-at'
import { FieldError }        from './form'
import { Form }              from './form'
import { cssString }         from './form'
import { errorEvents }       from './form'
import { errorsOf }          from './form'
import { fieldsOf }          from './form'

const Create = z.object({ kind: z.enum(['person', 'organization']), name: z.string().trim().min(1) })

class ContactArchived extends ValidationError {
  readonly code = 'contact_archived'
  constructor() {
    super('An archived contact is not renamed')
  }
}

class AlreadyArchived extends ConflictError {
  readonly code = 'contact.archived'
  constructor() {
    super('The contact is archived')
  }
}

class SignInAgain extends UnauthorizedError {
  readonly code = 'session.gone'
  constructor() {
    super('Sign in again')
  }
}

describe('Form', () => {
  test('a form posts to its action through Datastar, with an id from its name and an alert of its own at its end', async () => {
    const create = action('create-contact', { input: Create, run: () => undefined })
    ;(await pagesAt(import.meta.dir, '')).post('/contacts', create)
    const done = encodeURIComponent('{"createContact":{}}')

    expect((await Form({ action: create, children: 'fields' })).toString()).toBe(
      `<form id="form-create-contact" data-signals:create-contact="{}" data-on:submit__prevent="@post(&#39;/contacts?form&amp;done=${done}&#39;)">`
      + 'fields<p role="alert" data-error-for="_form"><span></span></p></form>',
    )
  })

  test('the params of its action\'s path are those it is given', async () => {
    const rename = action('rename-contact', { input: Create, run: () => undefined })
    ;(await pagesAt(import.meta.dir, '')).post('/contacts/:contactId/rename', rename)

    expect((await Form({ action: rename, params: { contactId: 'c-1' }, children: '' })).toString()).toContain('@post(&#39;/contacts/c-1/rename?form')
  })

  test('its signals are its own, under its action\'s name; done, they go back to what they started with, and the page takes the rest', async () => {
    const create = action('create-contact', { input: Create, run: () => undefined })
    ;(await pagesAt(import.meta.dir, '')).post('/contacts', create)
    const form = (await Form({ action: create, initial: { kind: 'person', name: '' }, done: { creating: false }, children: '' })).toString()

    expect(form).toContain('data-signals:create-contact="{&quot;kind&quot;:&quot;person&quot;,&quot;name&quot;:&quot;&quot;}"')
    expect(form).toContain(`done=${encodeURIComponent('{"createContact":{"kind":"person","name":""},"creating":false}')}`)
  })

  test('the error of a field is an alert with no look of its own, empty until its action fills it', async () => {
    expect((await FieldError({ name: 'name', id: 'name-error' })).toString()).toBe('<p id="name-error" role="alert" data-error-for="name"><span></span></p>')
    expect((await FieldError({ name: 'kind' })).toString()).toBe('<p role="alert" data-error-for="kind"><span></span></p>')
  })
})

describe('the errors of a form', () => {
  test('a field\'s name, whatever it holds, never ends its selector nor its line of the event', async () => {
    const [painted] = await errorEvents('form-a', ['a"b]\nc\\d'], new Map())
    const selector = painted!.split('\n').find(line => line.startsWith('data: selector '))!
    expect(selector).toBe('data: selector #form-a [data-error-for="a\\"b]\\a c\\\\d"]')
    expect(painted!.split('\n').filter(line => line.startsWith('data: '))).toHaveLength(3)
    expect(cssString('plain-name')).toBe('plain-name')
  })

  test('each issue of a ZodError is the error of its field, the first one only; one of no field, of the form', () => {
    const refused = Create.extend({ name: z.string().min(3).max(4) }).refine(() => false, 'Never').safeParse({ kind: 'robot', name: '' })

    expect([...errorsOf(refused.error)!.keys()]).toEqual(['kind', 'name'])
    expect([...errorsOf(z.object({}).refine(() => false, 'Never').safeParse({}).error)!]).toEqual([['_form', 'Never']])
  })

  test('an error of a rule the person may fix or should know is the error of the whole form; a bug is none of a form', () => {
    expect([...errorsOf(new ContactArchived())!]).toEqual([['_form', 'An archived contact is not renamed']])
    expect([...errorsOf(new AlreadyArchived())!]).toEqual([['_form', 'The contact is archived']])
    expect(errorsOf(new SignInAgain())).toBeUndefined()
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
