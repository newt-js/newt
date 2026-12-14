import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
// --------------------------------------------------------
import { eventStream }   from './datastar-events'
import { patchElements } from './datastar-events'
import { patchSignals }  from './datastar-events'

describe('Datastar events', () => {
  test('patch-elements: each line of HTML a line of data, after where and how if given', () => {
    expect(patchElements('<tbody id="rows">\n  <tr></tr>\n</tbody>')).toBe('event: datastar-patch-elements\ndata: elements <tbody id="rows">\ndata: elements   <tr></tr>\ndata: elements </tbody>\n\n')
    expect(patchElements('<tr></tr>', { selector: '#rows', mode: 'append' })).toBe('event: datastar-patch-elements\ndata: selector #rows\ndata: mode append\ndata: elements <tr></tr>\n\n')
    expect(patchElements('<p id="a"></p>', { mode: 'outer' })).not.toContain('mode')
  })

  test('patch-signals: the signals as JSON on one line', () => {
    expect(patchSignals({ creating: false, name: 'a\nb' })).toBe('event: datastar-patch-signals\ndata: signals {"creating":false,"name":"a\\nb"}\n\n')
  })

  test('a stream of them is text/event-stream, never cached', async () => {
    const stream = eventStream(patchSignals({ a: 1 }), patchSignals({ b: 2 }))

    expect([stream.headers.get('content-type'), stream.headers.get('cache-control')]).toEqual(['text/event-stream', 'no-cache'])
    expect(await stream.text()).toBe('event: datastar-patch-signals\ndata: signals {"a":1}\n\nevent: datastar-patch-signals\ndata: signals {"b":2}\n\n')
  })
})
