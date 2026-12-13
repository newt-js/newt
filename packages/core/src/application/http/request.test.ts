import { describe }    from 'bun:test'
import { expect }      from 'bun:test'
import { test }        from 'bun:test'
// --------------------------------------------------------
import { clientIp }    from './request'
import { noteRequest } from './request'
import { requestHost } from './request'
import { withParams }  from './request'

describe('clientIp', () => {
  test('is the address noted for the request, null for one nobody noted', () => {
    const noted = new Request('http://app.test/')
    noteRequest(noted, '203.0.113.9', 0)

    expect([clientIp(noted), clientIp(new Request('http://app.test/'))]).toEqual(['203.0.113.9', null])
  })
})

const ipOf = (trustProxy: number, forwarded?: string) => {
  const request = new Request('http://shop.test/', { headers: forwarded ? { 'x-forwarded-for': forwarded } : {} })
  noteRequest(request, '127.0.0.1', trustProxy)
  return clientIp(request)
}

const hostOf = (trustProxy: number, forwarded: string) => {
  const request = new Request('http://shop.test/', { headers: { host: 'internal.lan', 'x-forwarded-host': forwarded } })
  noteRequest(request, '127.0.0.1', trustProxy)
  return requestHost(request)
}

describe('noteRequest', () => {
  test('the socket\'s address, whatever X-Forwarded-For says, unless a proxy is trusted', () => {
    expect([ipOf(0), ipOf(0, '203.0.113.9')]).toEqual(['127.0.0.1', '127.0.0.1'])
  })

  test('behind trusted proxies, the one the first of them saw, never what the client wrote before it', () => {
    expect(ipOf(1, '203.0.113.9')).toBe('203.0.113.9')
    expect(ipOf(1, '6.6.6.6, 203.0.113.9')).toBe('203.0.113.9')
    expect(ipOf(2, '6.6.6.6, 203.0.113.9, 10.0.0.2')).toBe('203.0.113.9')
    expect(ipOf(2, '203.0.113.9')).toBe('203.0.113.9')
  })

  test('behind a proxy that said nothing, the socket\'s', () => {
    expect(ipOf(1)).toBe('127.0.0.1')
  })

  test('without a trusted proxy, nobody vouches for X-Forwarded-Host: Host decides', () => {
    expect(hostOf(0, 'shop.example')).toBe('internal.lan')
  })

  test('behind trusted proxies, the host the first of them was asked for, in lower case', () => {
    expect(hostOf(1, 'Shop.Example')).toBe('shop.example')
    expect(hostOf(2, 'evil.test, shop.example, internal.lan')).toBe('shop.example')
  })
})

describe('requestHost', () => {
  test('is its Host, in lower case, or none', () => {
    expect(requestHost(new Request('http://app.test/', { headers: { host: 'Shop.Example' } }))).toBe('shop.example')
    expect(requestHost(new Request('http://app.test/'))).toBeNull()
  })
})

describe('withParams', () => {
  test('gives the request its params, and its cookies read from its header', () => {
    const request = withParams<'/things/:id'>(new Request('http://app.test/things/7', { headers: { cookie: 'session=ana; theme=dark' } }), { id: '7' })

    expect(request.params.id).toBe('7')
    expect([request.cookies.get('session'), request.cookies.get('theme')]).toEqual(['ana', 'dark'])
  })

  test('a request without cookies has none', () => {
    expect(withParams(new Request('http://app.test/'), {}).cookies.size).toBe(0)
  })
})
