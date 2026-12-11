import { expect }         from 'bun:test'
import { test }           from 'bun:test'
// --------------------------------------------------------
import type { PageProps } from '../page/page'
import { livePages }      from './live'
import { liveStream }     from './live'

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
  const answer = liveStream('/contacts', props)
  const reader = answer.body!.getReader()
  const read = async () => new TextDecoder().decode((await reader.read()).value)

  expect(answer.headers.get('content-type')).toBe('text/event-stream')
  expect(await read()).toBe(': live\n\n')
  const [page] = [...livePages()].filter(each => each.props === props)
  expect(page!.path).toBe('/contacts')

  page!.send('event: datastar-patch-signals\ndata: signals {"n":1}\n\n')
  expect(await read()).toBe('event: datastar-patch-signals\ndata: signals {"n":1}\n\n')

  closing.abort()
  expect((await reader.read()).done).toBe(true)
  expect([...livePages()].some(each => each.props === props)).toBe(false)
})

test('a stream the browser cancels leaves the open pages too', async () => {
  const props = propsOf(new AbortController().signal)
  const reader = liveStream('/contacts', props).body!.getReader()
  await reader.read()

  await reader.cancel()
  expect([...livePages()].some(each => each.props === props)).toBe(false)
})
