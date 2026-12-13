import { Html }           from '@newt-js/html'
import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { z }              from 'zod'
// --------------------------------------------------------
import { HttpRouter }     from '../../../../application/http/router/http-router'
import { inPage }         from '../page-scope/page-scope'
import type { PageProps } from '../page/page'
import { pagesAt }        from '../pages-at/pages-at'
import { definitionOf }   from './region'
import { item }           from './region'
import { itemEvents }     from './region'
import { more }           from './region'
import { refresh }        from './region'
import { region }         from './region'
import type { Region }    from './region'

const page = (modules: Record<string, unknown> = {}, params: Record<string, string> = {}): PageProps =>
  ({ request: new Request('http://ws.test/contacts') as PageProps['request'], params, actor: { userId: 'ana' }, stylesheet: null, datastar: '/d.js', live: null, modules })

/** A region registered as a GET at this path of a pages' router at this prefix. */
async function served(region: Region<any>, path: string, prefix = ''): Promise<void> {
  (await pagesAt(import.meta.dir, prefix)).get(path, region)
}

describe('region', () => {
  test('paints its element with its name as id, from its signals as they start and the modules of its page', async () => {
    const Rows = region('contact-rows', {
      signals: z.object({ search: z.string().default('') }),
      render: ({ search }, { modules, actor }) => new Html(`<tbody class="rows"><tr><td>${String(modules.who)} ${actor?.userId} [${search}]</td></tr></tbody>`),
    })
    await served(Rows, '/contacts/rows')

    expect((await inPage(page({ who: 'contacts' }), () => Rows({}))).toString()).toBe('<tbody id="contact-rows" class="rows"><tr><td>contacts ana []</td></tr></tbody>')
    expect((await inPage(page({ who: 'contacts' }), () => Rows({ search: 'an' }))).toString()).toContain('[an]')
  })

  test('refuses a name that cannot be an id, an element with an id of its own, no element, and a page that is not there', async () => {
    const painting = async (html: string) => {
      const painted = region('rows', { render: () => new Html(html) })
      await served(painted, '/rows')
      return painted
    }

    expect(() => region('Contact rows', { render: () => new Html('<p></p>') })).toThrow('in lower case with hyphens')
    const own = await painting('<p id="mine"></p>')
    await expect(inPage(page(), () => own({}))).rejects.toThrow('paints an element with an id of its own')
    const text = await painting('just text')
    await expect(inPage(page(), () => text({}))).rejects.toThrow('paints no element')
    await expect((await painting('<p></p>'))({})).rejects.toThrow('painted outside a page')
  })

  test('a region registered nowhere is not painted: a page that shows it could never paint it again', async () => {
    const Rows = region('rows', { render: () => new Html('<tbody></tbody>') })

    await expect(inPage(page(), () => Rows({}))).rejects.toThrow('The region rows is painted, but registered nowhere')
    expect(() => refresh(Rows)).toThrow('registered nowhere')
  })

  test('it is registered as a GET of the pages\' router, once: by another method, on another router, or twice by name, it stops', async () => {
    const Rows = region('rows', { render: () => new Html('<tbody></tbody>') })
    const router = await pagesAt(import.meta.dir, '')

    expect(() => router.post('/rows', Rows)).toThrow('register it with get')
    expect(() => new HttpRouter({ prefix: '' }).get('/rows', Rows)).toThrow('on a router pagesAt did not make')
    router.get('/rows', Rows)
    expect(() => router.get('/other', region('rows', { render: () => new Html('<p></p>') }))).toThrow('are both named rows')
  })

  test('refresh is the @get of where it is registered, its params those of the page it is painted in', async () => {
    const Rows = region('rows', { render: () => new Html('<tbody></tbody>') })
    const Sheet = region('sheet', { render: () => new Html('<div></div>') })
    await served(Rows, '/contacts/rows', '/auth')
    await served(Sheet, '/contacts/:contactId/sheet')

    expect(refresh(Rows)).toBe("@get('/auth/contacts/rows?' + (document.getElementById('rows')?.dataset.pinned ?? ''))")
    expect(refresh(Rows, { append: true })).toBe("@get('/auth/contacts/rows?append' + (document.getElementById('rows')?.dataset.pinned ?? ''))")
    expect(inPage(page({}, { contactId: 'c-1' }), () => refresh(Sheet))).toContain("@get('/contacts/c-1/sheet?'")
    expect(() => refresh(Sheet)).toThrow('no contactId was given')
  })

  test('refresh sends values of its signals for that request alone, in its query, escaped as a post does', async () => {
    const Rows = region('rows', { signals: z.object({ cursor: z.string().default('') }), render: () => new Html('<tbody></tbody>') })
    await served(Rows, '/rows')

    expect(refresh(Rows, { append: true, input: { cursor: "a'b" } })).toBe("@get('/rows?append&input=%7B%22cursor%22%3A%22a%27b%22%7D' + (document.getElementById('rows')?.dataset.pinned ?? ''))")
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
    expect(item('a', 'last')).toEqual({ 'data-item': 'a', 'data-place': 'last' })
    expect(item('a', { before: 'b' })).toEqual({ 'data-item': 'a', 'data-place': 'before:b' })
    expect(() => item('a', { before: 'b"]' })).toThrow('only letters, digits, hyphens and underscores')
  })

  test('an item painted alone goes where it is, or where its place says; another painted instead is a mistake', () => {
    const patch = (html: string, { selector, mode }: { selector: string, mode: string }) => `${mode} ${selector} ${html}`
    const rows = (inner: string) => `<tbody>${inner}</tbody>`
    expect(itemEvents('rows', 'a', rows('<tr data-item="a" data-place="before:b">A</tr>'), true, patch)).toEqual(['outer #rows > [data-item="a"] <tr data-item="a">A</tr>'])
    expect(itemEvents('rows', 'a', rows('<tr data-item="a">A</tr>'), false, patch)).toEqual(['prepend #rows <tr data-item="a">A</tr>'])
    expect(itemEvents('rows', 'a', rows('<tr data-item="a" data-place="before:b">A</tr>'), false, patch)).toEqual(['before #rows > [data-item="b"] <tr data-item="a">A</tr>'])
    expect(itemEvents('rows', 'a', rows('<tr data-item="a" data-place="last">A</tr>'), false, patch)).toEqual(['after #rows > [data-item]:last-child <tr data-item="a">A</tr>'])
    expect(itemEvents('rows', 'a', rows(''), true, patch)).toEqual(['remove #rows > [data-item="a"] '])
    expect(itemEvents('rows', 'a', rows(''), false, patch)).toEqual([])
    expect(() => itemEvents('rows', 'a', rows('<tr>All of it</tr>'), false, patch)).toThrow('The region rows, asked for its item a alone, paints no item')
    expect(() => itemEvents('rows', 'a', rows('<tr data-item="a">A</tr><tr data-item="b">B</tr>'), false, patch)).toThrow('paints the items a, b')
  })

  test('more marks the row that asks for the next page, by what that page is of', async () => {
    const Rows = region('rows', { signals: z.object({ cursor: z.string().default('') }), render: () => new Html('<tbody></tbody>') })
    await served(Rows, '/rows')
    const asks = more(Rows, { cursor: 'c-1' })
    expect(asks['data-more']).toMatch(/^[a-z0-9]+$/)
    expect(asks['data-on-intersect__once']).toBe(`@get('/rows?append=${asks['data-more']}&input=%7B%22cursor%22%3A%22c-1%22%7D' + (document.getElementById('rows')?.dataset.pinned ?? ''))`)
    expect(more(Rows, { cursor: 'c-2' })['data-more']).not.toBe(asks['data-more'])
  })
})
