import { expect }         from 'bun:test'
import { test }           from 'bun:test'
// --------------------------------------------------------
import type { PageProps } from '../page/page'
import { LivePages }      from './live'

const propsOf = (signal: AbortSignal): PageProps => ({
  request: new Request('http://ws.test/_newt/live/contacts', { signal }) as PageProps['request'],
  params: {},
  actor: { userId: 'ana' },
  stylesheet: null,
  datastar: '/d.js',
  live: null,
  modules: {},
})

test('a live stream stays open, sends what it is given, and ends when the page closes', async () => {
  const closing = new AbortController()
  const props = propsOf(closing.signal)
  const pages = new LivePages()
  const answer = pages.stream('/contacts', props)
  const reader = answer.body!.getReader()
  const read = async () => new TextDecoder().decode((await reader.read()).value)

  expect(answer.headers.get('content-type')).toBe('text/event-stream')
  expect(await read()).toBe(': live\n\n')
  const [page] = [...pages.all()]
  expect(page!.path).toBe('/contacts')

  page!.send('event: datastar-patch-signals\ndata: signals {"n":1}\n\n')
  expect(await read()).toBe('event: datastar-patch-signals\ndata: signals {"n":1}\n\n')

  closing.abort()
  expect((await reader.read()).done).toBe(true)
  expect(pages.all().size).toBe(0)
})

test('a stream the browser cancels leaves the open pages too', async () => {
  const pages = new LivePages()
  const reader = pages.stream('/contacts', propsOf(new AbortController().signal)).body!.getReader()
  await reader.read()

  await reader.cancel()
  expect(pages.all().size).toBe(0)
})

test('the regions asked to be painted again at once are sent to every open page together, once', async () => {
  const pages = new LivePages()
  const readers = [pages.stream('/contacts', propsOf(new AbortController().signal)), pages.stream('/', propsOf(new AbortController().signal))]
    .map(each => each.body!.getReader())
  for (const reader of readers) {
    await reader.read()
  }

  pages.repaint('contact-rows')
  pages.repaint('contact-counts')
  pages.repaint('contact-rows')
  for (const reader of readers) {
    const sent = new TextDecoder().decode((await reader.read()).value)
    expect(sent).toContain(`for (const detail of [{"region":"contact-rows"},{"region":"contact-counts"}]) window.dispatchEvent(new CustomEvent('newt-repaint', { detail }))`)
    expect(sent.match(/newt-repaint/g)).toHaveLength(1)
  }
})

test('a region says which pages, and how: an item alone by its key, the region whole, or nothing; each told once', async () => {
  const pages = new LivePages()
  const open = (path: string) => pages.stream(path, propsOf(new AbortController().signal)).body!.getReader()
  const contacts = open('/contacts')
  const ana = open('/contacts/ana')
  for (const reader of [contacts, ana]) {
    await reader.read()
  }
  const told = async (reader: ReturnType<typeof open>) => {
    const sent = new TextDecoder().decode((await reader.read()).value)
    return JSON.parse(/for \(const detail of (\[.*?\])\)/.exec(sent)![1]!) as unknown
  }

  pages.repaint('contact-rows', page => page.path === '/contacts' ? 'ana' : false)
  pages.repaint('contact-rows', page => page.path === '/contacts' ? 'ana' : false)
  pages.repaint('contact-rows', page => page.path === '/contacts' ? 'luis' : false)
  pages.repaint('contact-sheet', page => page.path === '/contacts/ana')
  expect(await told(contacts)).toEqual([{ region: 'contact-rows', key: 'ana' }, { region: 'contact-rows', key: 'luis' }])
  expect(await told(ana)).toEqual([{ region: 'contact-sheet' }])

  // The region whole takes in its items; a key that is not one, or what fails to say, is the region whole.
  pages.repaint('contact-rows', () => 'ana')
  pages.repaint('contact-rows', page => page.path === '/contacts' ? true : 'a b')
  pages.repaint('contact-counts', () => {
    throw new Error('no')
  })
  expect(await told(contacts)).toEqual([{ region: 'contact-rows' }, { region: 'contact-counts' }])
  expect(await told(ana)).toEqual([{ region: 'contact-rows' }, { region: 'contact-counts' }])
})
