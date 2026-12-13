import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
// --------------------------------------------------------
import { captureLines }     from '../platform/capture-lines/capture-lines'
import { bodyBeforeRoute }  from './body'
import { handle }           from './body'
import { limitBody }        from './body'
import { PayloadTooLarge }  from './errors'
import type { HttpRequest } from './request'

const post = (body: RequestInit['body'], headers: Record<string, string> = { 'content-type': 'application/json' }) =>
  new Request('http://app.test/api/things', { method: 'POST', headers, body }) as HttpRequest

const echo = async (request: Request) => Response.json(await request.json())

describe('handle', () => {
  test('gives the route\'s answer', async () => {
    expect(await (await handle(echo)(post('{"a":1}'))).json()).toEqual({ a: 1 })
  })

  test('what the route throws is the answer of onError, or a toErrorResponse', async () => {
    const log = captureLines()
    try {
      const failing = () => {
        throw new Error('boom')
      }

      expect((await handle(failing)(post(''))).status).toBe(500)
      expect((await handle(failing, () => new Response('mine', { status: 418 }))(post(''))).status).toBe(418)
    } finally {
      log.restore()
    }
  })

  test('a body says it is JSON with application/json, with its charset or in any case, or a type built on it', async () => {
    const types = ['application/json', 'Application/JSON; charset=utf-8', 'application/merge-patch+json']

    expect(await Promise.all(types.map(async type => (await handle(echo)(post('{"a":1}', { 'content-type': type }))).status))).toEqual([200, 200, 200])
  })

  test('a body read as JSON that does not say it is JSON is a 415', async () => {
    const response = await handle(echo)(post('{"a":1}', { 'content-type': 'text/plain' }))

    expect(response.status).toBe(415)
    expect((await handle(echo)(post('{"a":1}', {}))).status).toBe(415)
    expect(await response.json()).toMatchObject({ code: 'unsupported_media_type' })
  })

  test('a body that cannot be read as JSON or as a form is a 400', async () => {
    const form = async (request: Request) => Response.json((await request.formData()).get('name'))

    expect((await handle(echo)(post('{ not json'))).status).toBe(400)
    expect((await handle(form)(post('--x\r\nbroken', { 'content-type': 'multipart/form-data; boundary=x' }))).status).toBe(400)
  })

  test('a body longer than it may be is a 413, whether its length is told or not', async () => {
    const told = await handle(echo, undefined, 10)(post('{"a":1}', { 'content-type': 'application/json', 'content-length': '500' }))
    const untold = await handle(echo, undefined, 10)(post(new Blob(['{"text":"', 'x'.repeat(50), '"}']).stream()))

    expect([told.status, untold.status]).toEqual([413, 413])
    expect(await told.json()).toMatchObject({ code: 'payload_too_large', params: { maxBytes: 10 } })
  })

  test('a body read twice is the route\'s own mistake: a 500', async () => {
    const log = captureLines()
    try {
      const twice = async (request: Request) => Response.json([await request.text(), await request.text()])

      expect((await handle(twice)(post('hello', {}))).status).toBe(500)
    } finally {
      log.restore()
    }
  })
})

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes)

describe('bodyBeforeRoute', () => {
  test('reads the bytes and leaves them for the route to read again', async () => {
    const request = post('hello')

    expect(text(await bodyBeforeRoute(request))).toBe('hello')
    expect(await request.text()).toBe('hello')
  })

  test('of a body held to a length, those bytes, refused past it', async () => {
    const held = post(new Blob(['hello']).stream())
    const long = post(new Blob(['x'.repeat(100)]).stream())
    limitBody(held, 10)
    limitBody(long, 10)

    expect(text(await bodyBeforeRoute(held))).toBe('hello')
    expect(await held.text()).toBe('hello')
    await expect(bodyBeforeRoute(long)).rejects.toThrow(PayloadTooLarge)
  })

  test('no body is no bytes', async () => {
    expect((await bodyBeforeRoute(post(null))).byteLength).toBe(0)
  })
})

function streamed(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text)
  return new ReadableStream({
    start(controller) {
      for (let at = 0; at < bytes.length; at += 1024) {
        controller.enqueue(bytes.slice(at, at + 1024))
      }
      controller.close()
    },
  })
}


describe('limitBody', () => {
  test('a body whose length says it is too long is refused at once', () => {
    expect(() => limitBody(post('x'.repeat(10), { 'content-length': '5000' }), 100)).toThrow(PayloadTooLarge)
  })

  test('a body sent with no length is refused as it is read, however it is read', async () => {
    const text = post(streamed('x'.repeat(5000)), { 'content-type': 'text/plain' })
    const form = post(streamed(`name=${'x'.repeat(5000)}`), { 'content-type': 'application/x-www-form-urlencoded' })
    limitBody(text, 2048)
    limitBody(form, 2048)

    await expect(text.text()).rejects.toThrow(PayloadTooLarge)
    await expect(form.formData()).rejects.toThrow(PayloadTooLarge)
  })

  test('one within it is read as it would be', async () => {
    const json = post(streamed('{"a":1}'))
    const form = post(streamed('name=ana'), { 'content-type': 'application/x-www-form-urlencoded' })
    limitBody(json, 2048)
    limitBody(form, 2048)

    expect(await json.json()).toEqual({ a: 1 })
    expect((await form.formData()).get('name')).toBe('ana')
  })

  test('it is read once, as any body: a second read fails', async () => {
    const request = post(streamed('hello'))
    limitBody(request, 2048)

    expect(await request.text()).toBe('hello')
    expect(request.bodyUsed).toBe(true)
    await expect(request.text()).rejects.toThrow('Body already used')
  })

  test('a copy keeps its bytes and its params', async () => {
    const request = post(streamed('hello'))
    Object.defineProperty(request, 'params', { value: { id: '7' } })
    limitBody(request, 2048)

    const copy = request.clone()

    expect((copy as Request & { params: unknown }).params).toEqual({ id: '7' })
    expect([await copy.text(), await request.text()]).toEqual(['hello', 'hello'])
  })

  test('its stream may be passed on whole', async () => {
    const request = post(streamed('hello'))
    limitBody(request, 2048)

    expect(await new Response(request.body).text()).toBe('hello')
  })

  test('its stream is held to the limit too', async () => {
    const request = post(streamed('x'.repeat(5000)))
    limitBody(request, 2048)

    await expect(new Response(request.body).text()).rejects.toThrow(PayloadTooLarge)
  })

  test('a body still reads once its stream has been looked at', async () => {
    const json = post(streamed('{"a":1}'))
    const big = post(streamed('x'.repeat(5000)))
    limitBody(json, 2048)
    limitBody(big, 2048)

    expect(json.body).not.toBeNull()
    expect(big.body).not.toBeNull()

    expect(await json.json()).toEqual({ a: 1 })
    await expect(big.text()).rejects.toThrow(PayloadTooLarge)
  })

  test('a copy keeps its bytes once its stream has been looked at', async () => {
    const request = post(streamed('hello'))
    Object.defineProperty(request, 'params', { value: { id: '7' } })
    limitBody(request, 2048)
    void request.body

    const copy = request.clone()

    expect((copy as Request & { params: unknown }).params).toEqual({ id: '7' })
    expect([await copy.text(), await request.text()]).toEqual(['hello', 'hello'])
  })
})
