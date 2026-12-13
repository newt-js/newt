import { describe }           from 'bun:test'
import { expect }             from 'bun:test'
import { test }               from 'bun:test'
// --------------------------------------------------------
import { currentActor }       from '../../../domain/actor/current-actor/current-actor'
import { systemClock }        from '../../../domain/clock/system-clock/system-clock'
import { MemoryCluster }      from '../../cluster/memory-cluster/memory-cluster'
import { RateLimits }         from '../../runtime/rate-limits/rate-limits/rate-limits'
import type { Cors }          from '../cors'
import { CrossOriginRefused } from '../errors'
import { NotSignedIn }        from '../errors'
import { notes }              from '../request'
import { withParams }         from '../request'
import { HttpRouter }         from './http-router/http-router'
import { noStore }            from './layers'
import { sameOrigin }         from './layers'
import { signedIn }           from './layers'
import { withCookies }        from './layers'

const plain = withParams(new Request('http://shop.test/'), {})

describe('noStore', () => {
  test('an answer no cache keeps, unless it says how itself', async () => {
    expect((await noStore(() => new Response('ok'))(plain)).headers.get('cache-control')).toBe('no-store')
    expect((await noStore(() => new Response('ok', { headers: { 'cache-control': 'max-age=60' } }))(plain)).headers.get('cache-control')).toBe('max-age=60')
  })
})

describe('the layers of a route', () => {
  test('a request goes through each in order: its origin, its session, its limit, its guards, its group\'s middleware, its route', async () => {
    const seen: string[] = []
    const limit = new RateLimits(new MemoryCluster(), 'shop', systemClock).define('api.calls', { limit: 1, windowMs: 60_000 })
    const take = limit.take.bind(limit)
    limit.take = key => {
      seen.push('rateLimited')
      return take(key)
    }
    const router = new HttpRouter({ rateLimit: { limit } })
    router.authenticateWith(async request => {
      seen.push('signedIn')
      return request.headers.has('x-user') ? { userId: 'ana' } : null
    })
    const group = router.group('/things', {
      middleware: async (_, next) => {
        seen.push('middleware')
        return next()
      },
      cors: { origin: ['https://a.example'] },
    })
    group.post('', async () => {
      seen.push('route')
      return Response.json({ made: true }, { status: 201 })
    })
    router.guard('/things', () => {
      seen.push('guarded')
    })
    const post = (headers: Record<string, string>) => router.answer(new Request('http://shop.test/api/things', { method: 'POST', headers }))!

    expect((await post({ 'x-user': 'ana' })).status).toBe(201)
    expect(seen.splice(0)).toEqual(['signedIn', 'rateLimited', 'guarded', 'middleware', 'route'])

    const refused = await post({ 'x-user': 'ana', origin: 'https://a.example', 'sec-fetch-site': 'same-origin' })
    expect([refused.status, refused.headers.get('cache-control'), refused.headers.get('access-control-allow-origin')]).toEqual([429, 'no-store', 'https://a.example'])
    expect(seen.splice(0)).toEqual(['signedIn', 'rateLimited'])

    expect((await post({ 'x-user': 'ana', 'sec-fetch-site': 'cross-site', cookie: 'session=1' })).status).toBe(403)
    expect(seen.splice(0)).toEqual([])

    expect((await post({})).status).toBe(401)
    expect(seen.splice(0)).toEqual(['signedIn'])
  })
})

const me = () => Response.json(currentActor())
const request = (user?: string) => withParams(new Request('http://shop.test/', { headers: user ? { 'x-user': user } : {} }), {})
const byHeader = async (each: Request) => (each.headers.get('x-user') ? { userId: each.headers.get('x-user')! } : null)

describe('signedIn', () => {
  test('runs the route as whoever the authenticator says sent it', async () => {
    expect(await (await signedIn(me, () => byHeader)(request('ana'))).json()).toEqual({ userId: 'ana' })
  })

  test('NotSignedIn when nobody did, or while there is no authenticator', async () => {
    await expect(signedIn(me, () => byHeader)(request())).rejects.toThrow(NotSignedIn)
    await expect(signedIn(me, () => null)(request('ana'))).rejects.toThrow(NotSignedIn)
  })
})

describe('withCookies', () => {
  test('the cookies a route set or deleted go out in its answer, one Set-Cookie each', async () => {
    const request = withParams(new Request('http://shop.test/', { headers: { cookie: 'old=1' } }), {})

    const response = await withCookies(each => {
      each.cookies.set('a', '1')
      each.cookies.delete('old')
      return new Response('ok')
    })(request)

    expect(response.headers.getSetCookie()).toEqual([expect.stringMatching(/^a=1/), expect.stringMatching(/^old=;/)])
  })

  test('a route that set none answers as it was', async () => {
    const answer = new Response('ok')

    expect(await withCookies(() => answer)(withParams(new Request('http://shop.test/', { headers: { cookie: 'a=1' } }), {}))).toBe(answer)
  })
})

const ok = () => new Response(null, { status: 204 })

function send(headers: Record<string, string>, cors?: Cors) {
  const request = withParams(new Request('http://shop.test/api/cards', { method: 'POST', headers: { host: 'shop.test', ...headers } }), {})
  return () => sameOrigin(ok, cors)(request)
}

const SITE = (site: string) => ({ 'sec-fetch-site': site })

describe('sameOrigin', () => {
  test('a write a page of another site sends is refused, cookies or not', () => {
    for (const site of ['cross-site', 'same-site']) {
      expect(send(SITE(site))).toThrow(CrossOriginRefused)
      expect(send({ ...SITE(site), cookie: 'session=ana' })).toThrow(CrossOriginRefused)
    }
  })

  test('its own pages write, and so does the person by hand, and whoever sends from no page', () => {
    expect(send(SITE('same-origin'))).not.toThrow()
    expect(send(SITE('none'))).not.toThrow()
    expect(send({})).not.toThrow()
  })

  test('without Sec-Fetch-Site, an older browser\'s Origin decides: its own host, or refused', () => {
    expect(send({ origin: 'http://shop.test' })).not.toThrow()
    expect(send({ origin: 'https://evil.test' })).toThrow(CrossOriginRefused)
    expect(send({ origin: 'null' })).toThrow(CrossOriginRefused)
    expect(send({ origin: 'http://SHOP.test' })).not.toThrow()
    expect(send({ ...SITE('same-site'), origin: 'http://shop.test' })).toThrow(CrossOriginRefused)
  })

  test('its Origin is checked against the host noted behind a proxy', () => {
    const request = withParams(new Request('http://internal.lan/api/cards', { method: 'POST', headers: { host: 'internal.lan', origin: 'https://shop.example' } }), {})
    notes.set(request, { ip: null, host: 'Shop.Example' })

    expect(() => sameOrigin(ok, undefined)(request)).not.toThrow()
  })

  test('an origin its cors names gets through, but never with cookies', () => {
    const cors: Cors = { origin: ['https://inspector.test'] }
    const elsewhere = { ...SITE('cross-site'), origin: 'https://inspector.test' }

    expect(send(elsewhere, cors)).not.toThrow()
    expect(send({ ...elsewhere, origin: 'https://evil.test' }, cors)).toThrow(CrossOriginRefused)
    expect(send({ ...elsewhere, cookie: 'session=ana' }, cors)).toThrow(CrossOriginRefused)
    expect(send(elsewhere, { origin: '*' })).not.toThrow()
    expect(send({ origin: 'https://sibling.shop.test', cookie: 'session=ana' }, { origin: '*' })).toThrow(CrossOriginRefused)
  })
})
