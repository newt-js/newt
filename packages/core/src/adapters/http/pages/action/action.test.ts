import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { z }                from 'zod'
// --------------------------------------------------------
import { HttpRouter }       from '../../../../application/http/router/http-router'
import { inPage }           from '../page-scope/page-scope'
import type { PageProps }   from '../page/page'
import { pagesAt }          from '../pages-at/pages-at'
import type { ActionProps } from './action'
import { action }           from './action'
import { formIdOf }         from './action'
import { post }             from './action'
import { signalsNameOf }    from './action'

const Create = z.object({ name: z.string().trim().min(1) })

describe('action', () => {
  test('called on its own, it parses what it is given with its schema, keeps only its own, and runs with its modules', async () => {
    const made: unknown[] = []
    const create = action('create-contact', {
      input: Create,
      run: async (input, { modules }: ActionProps<{ log: unknown[] }>) => {
        modules.log.push(input)
        return 'made'
      },
    })

    expect(await create({ name: ' Ana ', other: true } as z.input<typeof Create>, { modules: { log: made }, actor: null })).toBe('made')
    expect(made).toEqual([{ name: 'Ana' }])
    await expect(create({ name: ' ' }, { modules: { log: made }, actor: null })).rejects.toThrow()
    expect(made).toHaveLength(1)
  })

  test('its name is its form\'s id and its signals\', in camelCase: lower case with hyphens, or it stops', () => {
    const create = action('create-contact', { input: Create, run: () => undefined })

    expect([formIdOf(create), signalsNameOf(create)]).toEqual(['form-create-contact', 'createContact'])
    expect(() => action('createContact', { input: Create, run: () => undefined })).toThrow('in lower case with hyphens')
  })

  test('post is the @post of where it is registered, its params filled, over the page\'s own; before, it says why it has none', async () => {
    const create = action('create-contact', { input: Create, run: () => undefined })
    const rename = action('rename-contact', { input: Create, run: () => undefined })
    expect(() => post(create)).toThrow('registered nowhere')
    const router = await pagesAt(import.meta.dir, '/app')
    router.post('/contacts', create)
    router.group('/contacts/:contactId').post('/rename', rename)

    expect(post(create)).toBe('@post(\'/app/contacts\')')
    expect(post(create, { done: { creating: false, name: '' } })).toBe(`@post('/app/contacts?done=${encodeURIComponent('{"creating":false,"name":""}')}')`)
    expect(post(create, { form: true, done: { name: '' } })).toBe(`@post('/app/contacts?form&done=${encodeURIComponent('{"name":""}')}')`)
    expect(post(create, { input: { name: 'Ana' } })).toBe(`@post('/app/contacts?input=${encodeURIComponent('{"name":"Ana"}')}')`)
    expect(post(rename, { params: { contactId: 'c 1' } })).toBe('@post(\'/app/contacts/c%201/rename\')')
    expect(inPage({ params: { contactId: 'c-2' } } as unknown as PageProps, () => post(rename))).toBe('@post(\'/app/contacts/c-2/rename\')')
    expect(() => post(rename)).toThrow('no contactId was given')
  })

  test('it is registered as a POST of the pages\' router, once: by another method, on another router, or twice by name, it stops', async () => {
    const create = action('create-contact', { input: Create, run: () => undefined })
    const router = await pagesAt(import.meta.dir, '')

    expect(() => router.get('/contacts', create)).toThrow('register it with post')
    expect(() => new HttpRouter({ prefix: '' }).post('/contacts', create)).toThrow('on a router pagesAt did not make')
    router.post('/contacts', create)
    expect(() => router.post('/people', action('create-contact', { input: Create, run: () => undefined }))).toThrow('are both named create-contact')
  })

  test('what a person wrote, in its input or its done, cannot end the expression\'s string and run what follows', async () => {
    const create = action('create-contact', { input: Create, run: () => undefined })
    ;(await pagesAt(import.meta.dir, '')).post('/contacts', create)
    const name = 'x\')-alert(document.domain)-(\'!*~"\\'

    const expression = post(create, { input: { name }, done: { name } })
    const inside = /^@post\('([^']*)'\)$/.exec(expression)![1]!
    expect(inside).not.toMatch(/[()'"\\]/)
    const query = new URLSearchParams(inside.slice(inside.indexOf('?') + 1))
    expect(JSON.parse(query.get('input')!)).toEqual({ name })
    expect(JSON.parse(query.get('done')!)).toEqual({ name })
  })
})
