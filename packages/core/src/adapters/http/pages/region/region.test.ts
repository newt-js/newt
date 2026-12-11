import { Html }           from '@newt-js/html'
import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { z }              from 'zod'
// --------------------------------------------------------
import { inPage }         from '../page-scope/page-scope'
import type { PageProps } from '../page/page'
import { definitionOf }   from './region'
import { item }           from './region'
import { refresh }        from './region'
import { region }         from './region'
import { servedAt }       from './region'

const page = (modules: Record<string, unknown> = {}): PageProps =>
  ({ request: new Request('http://ws.test/contacts') as PageProps['request'], params: {}, actor: { userId: 'ana' }, stylesheet: null, datastar: '/d.js', live: null, modules })

describe('region', () => {
  test('paints its element with its name as id, from its signals as they start and the modules of its page', async () => {
    const Rows = region('contact-rows', {
      signals: z.object({ search: z.string().default('') }),
      render: ({ search }, { modules, actor }) => new Html(`<tbody class="rows"><tr><td>${String(modules.who)} ${actor?.userId} [${search}]</td></tr></tbody>`),
    })

    expect((await inPage(page({ who: 'contacts' }), () => Rows({}))).toString()).toBe('<tbody id="contact-rows" class="rows"><tr><td>contacts ana []</td></tr></tbody>')
    expect((await inPage(page({ who: 'contacts' }), () => Rows({ search: 'an' }))).toString()).toContain('[an]')
  })

  test('refuses a name that cannot be an id, an element with an id of its own, no element, and a page that is not there', async () => {
    const painting = (html: string) => region('rows', { render: () => new Html(html) })

    expect(() => region('Contact rows', { render: () => new Html('<p></p>') })).toThrow('in lower case with hyphens')
    await expect(inPage(page(), () => painting('<p id="mine"></p>')({}))).rejects.toThrow('paints an element with an id of its own')
    await expect(inPage(page(), () => painting('just text')({}))).rejects.toThrow('paints no element')
    await expect(painting('<p></p>')({})).rejects.toThrow('painted outside a page')
  })

  test('refresh is the @get of its endpoint, once pagesAt serves it; before, it says why it has none', () => {
    const Rows = region('rows', { render: () => new Html('<tbody></tbody>') })

    expect(() => refresh(Rows)).toThrow('The region rows has no endpoint')
    servedAt(definitionOf(Rows), '/auth/_newt/regions/rows')
    expect(refresh(Rows)).toBe("@get('/auth/_newt/regions/rows')")
    expect(refresh(Rows, { append: true })).toBe("@get('/auth/_newt/regions/rows?append')")
  })

  test('refresh sends values of its signals for that request alone, in its query, escaped as a post does', () => {
    const Rows = region('rows', { signals: z.object({ cursor: z.string().default('') }), render: () => new Html('<tbody></tbody>') })
    servedAt(definitionOf(Rows), '/_newt/regions/rows')

    expect(refresh(Rows, { append: true, input: { cursor: "a'b" } })).toBe("@get('/_newt/regions/rows?append&input=%7B%22cursor%22%3A%22a%27b%22%7D')")
  })

  test('a region keeps in the URL the signals it names, or all of them', () => {
    const signals = z.object({ search: z.string().default(''), cursor: z.string().default('') })
    const render = () => new Html('<tbody></tbody>')

    expect(definitionOf(region('some', { url: ['search'], signals, render })).url).toEqual(['search'])
    expect(definitionOf(region('every', { url: true, signals, render })).url).toEqual(['search', 'cursor'])
    expect(definitionOf(region('none', { signals, render })).url).toEqual([])
  })

  test('item marks an item with its key, and refuses one that a selector could not name as it is', () => {
    expect(item('01a2-ff_3')).toEqual({ 'data-item': '01a2-ff_3' })
    expect(() => item('a"] , body')).toThrow('only letters, digits, hyphens and underscores')
    expect(() => item('')).toThrow()
  })
})
