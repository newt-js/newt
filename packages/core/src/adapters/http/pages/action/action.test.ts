import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
import { z }                  from 'zod'
// --------------------------------------------------------
import type { ActionProps }   from './action'
import { action }             from './action'
import { actionServedAt }     from './action'
import { definitionOfAction } from './action'
import { post }               from './action'
import { signalsNameOf }      from './action'

const Create = z.object({ name: z.string().trim().min(1) })

describe('action', () => {
  test('called on its own, it parses what it is given with its schema, keeps only its own, and runs with its modules', async () => {
    const made: unknown[] = []
    const create = action(Create, async (input, { modules }: ActionProps<{ log: unknown[] }>) => {
      modules.log.push(input)
      return 'made'
    })

    expect(await create({ name: ' Ana ', other: true } as z.input<typeof Create>, { modules: { log: made }, actor: null })).toBe('made')
    expect(made).toEqual([{ name: 'Ana' }])
    await expect(create({ name: ' ' }, { modules: { log: made }, actor: null })).rejects.toThrow()
    expect(made).toHaveLength(1)
  })

  test('post is the @post of its endpoint, once pagesAt answers it; before, it says why it has none', () => {
    const create = action(Create, () => undefined)

    expect(() => post(create)).toThrow('This action has no endpoint')
    actionServedAt(definitionOfAction(create), '/_newt/actions/contacts/create/createContact')
    expect(post(create)).toBe("@post('/_newt/actions/contacts/create/createContact')")
    expect(post(create, { done: { creating: false, name: '' } })).toBe(`@post('/_newt/actions/contacts/create/createContact?done=${encodeURIComponent('{"creating":false,"name":""}')}')`)
    expect(post(create, { form: true, done: { name: '' } })).toBe(`@post('/_newt/actions/contacts/create/createContact?form&done=${encodeURIComponent('{"name":""}')}')`)
    expect(post(create, { input: { name: 'Ana' } })).toBe(`@post('/_newt/actions/contacts/create/createContact?input=${encodeURIComponent('{"name":"Ana"}')}')`)
    expect(signalsNameOf(create)).toBe('createContact')
  })
})
