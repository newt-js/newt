import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
import { z }                  from 'zod'
// --------------------------------------------------------
import { action }             from '../action/action'
import { region }             from '../region/region'
import type { SignalPath }    from './signals'
import { field }              from './signals'
import { set }                from './signals'
import { signal }             from './signals'

const createContact = action('create-contact', { input: z.object({ kind: z.enum(['person', 'organization']), name: z.string() }), run: () => undefined })
const Rows = region('rows', {
  signals: z.object({ search: z.string().default(''), archived: z.boolean().default(false) }),
  render: () => {
    throw new Error('not painted')
  },
})

describe('signals', () => {
  test('a region\'s signals are the page\'s; an action\'s, under its form\'s name', () => {
    expect(String(field(Rows, 'search'))).toBe('search')
    expect(String(field(createContact, 'name'))).toBe('createContact.name')
    expect(signal(createContact, 'kind')).toBe('$createContact.kind')
    expect(signal(Rows, 'archived')).toBe('$archived')
  })

  test('set writes each value as JSON, of the type its schema says', () => {
    expect(set(createContact, { kind: 'person', name: 'Ana "la de Acme"' })).toBe('$createContact.kind = "person"; $createContact.name = "Ana \\"la de Acme\\""')
    expect(set(Rows, { archived: true })).toBe('$archived = true')
    expect(set(createContact, { kind: null })).toBe('$createContact.kind = null')
    expect(() => set(Rows, {})).toThrow('set() is given no signal to set')
  })

  test('a name or a value its schema does not have does not compile, nor a path written by hand', () => {
    // @ts-expect-error: a string is no path a schema gave
    const bound: SignalPath = 'search'
    expect(String(bound)).toBe('search')
    // @ts-expect-error: no such signal
    field(Rows, 'serch')
    // @ts-expect-error: not one of its kinds
    set(createContact, { kind: 'persona' })
    // @ts-expect-error: not a boolean
    set(Rows, { archived: 'yes' })
    expect(true).toBe(true)
  })
})
