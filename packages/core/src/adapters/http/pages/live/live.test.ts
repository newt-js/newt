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
    expect(sent).toContain(`new CustomEvent('newt-repaint', { detail: ["contact-rows","contact-counts"] })`)
    expect(sent.match(/newt-repaint/g)).toHaveLength(1)
  }
})
