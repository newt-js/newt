import { describe }    from 'bun:test'
import { expect }      from 'bun:test'
import { test }        from 'bun:test'
// --------------------------------------------------------
import { corsHeaders } from './cors'
import { withCors }    from './cors'
import { withParams }  from './request'

const from = (origin?: string) => withParams(new Request('http://app.test/', { headers: origin ? { origin } : {} }), {})

describe('corsHeaders', () => {
  test('a preflight says what a page may send, and for how long it is kept', () => {
    const headers = corsHeaders({ origin: '*', headers: ['authorization'] }, from('https://a.test'), ['GET', 'OPTIONS'])

    expect(headers).toEqual({
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'authorization',
      'access-control-max-age': '86400',
    })
  })

  test('any other answer says what it may read', () => {
    expect(corsHeaders({ origin: ['https://a.test'], expose: ['etag'] }, from('https://a.test'))).toEqual({
      vary: 'origin',
      'access-control-allow-origin': 'https://a.test',
      'access-control-expose-headers': 'etag',
    })
  })

  test('an origin that is not listed, or none, gets only Vary', () => {
    expect(corsHeaders({ origin: ['https://a.test'] }, from('https://evil.test'))).toEqual({ vary: 'origin' })
    expect(corsHeaders({ origin: ['https://a.test'] }, from())).toEqual({ vary: 'origin' })
  })
})

describe('withCors', () => {
  const answer = (headers: Record<string, string>, cors: Parameters<typeof withCors>[1] = { origin: ['https://a.test'], expose: ['etag', 'x-total'] }) =>
    withCors(() => new Response('ok', { headers }), cors)(from('https://a.test')) as Promise<Response>

  test('says in the answer what a page of that origin may read', async () => {
    const response = await answer({})

    expect([response.headers.get('access-control-allow-origin'), response.headers.get('vary')]).toEqual(['https://a.test', 'origin'])
  })

  test('joins the answer\'s lists with CORS\'s, each name once whatever its case, the first spelling kept', async () => {
    const response = await answer({ vary: 'Accept, Origin', 'access-control-expose-headers': ' , ETag,' })

    expect([response.headers.get('vary'), response.headers.get('access-control-expose-headers')]).toEqual(['Accept, Origin', 'ETag, x-total'])
  })

  test('a list that says * is * alone', async () => {
    expect((await answer({ vary: '*' })).headers.get('vary')).toBe('*')
  })

  test('who may call is CORS\'s alone: the answer\'s own are left out where CORS gives none', async () => {
    const response = await answer({ 'access-control-allow-origin': '*', 'access-control-allow-credentials': 'true' })

    expect([response.headers.get('access-control-allow-origin'), response.headers.get('access-control-allow-credentials')]).toEqual(['https://a.test', null])
  })

  test('without cors, the route is as it was', () => {
    const route = () => new Response('ok')

    expect(withCors(route, undefined)).toBe(route)
  })
})
