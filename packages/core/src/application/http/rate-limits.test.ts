import { describe }        from 'bun:test'
import { expect }          from 'bun:test'
import { test }            from 'bun:test'
// --------------------------------------------------------
import { runAsActor }      from '../../domain/actor/run-as-actor/run-as-actor'
import { systemClock }     from '../../domain/clock/system-clock/system-clock'
import { TooManyRequests } from '../../domain/errors/too-many-requests/too-many-requests'
import type { Cluster }    from '../cluster/cluster'
import { MemoryCluster }   from '../cluster/memory-cluster/memory-cluster'
import { RateLimits }      from '../runtime/rate-limits/rate-limits/rate-limits'
import { addLimits }       from './rate-limits'
import { rateLimited }     from './rate-limits'
import { noteRequest }     from './request'
import { withParams }      from './request'
import { HttpRouter }      from './router/http-router/http-router'

const limits = new RateLimits(new MemoryCluster(), 'shop', systemClock)
const api = { limit: limits.define('api.calls', { limit: 10, windowMs: 60_000 }) }
const cards = { limit: limits.define('card.create', { limit: 1, windowMs: 60_000 }) }

describe('addLimits', () => {
  test('the outer ones first, then its own, each limit once', () => {
    expect(addLimits(api, [cards, api])).toEqual([api, cards])
  })

  test('false leaves out those above', () => {
    expect(addLimits(api, false)).toBe(false)
  })

  test('one limit is a list of one, and none anywhere is none', () => {
    expect(addLimits(api, undefined)).toEqual([api])
    expect(addLimits(false, cards)).toEqual([cards])
    expect(addLimits(undefined, undefined)).toEqual([])
  })
})

function context(name: string, cluster: Cluster) {
  const rateLimits = new RateLimits(cluster, name, systemClock)
  const router = new HttpRouter({ rateLimit: { limit: rateLimits.define('api.calls', { limit: 1, windowMs: 60_000 }) } })
  router.authenticateWith(async request => ({ userId: request.headers.get('x-user')! }))
  router.get('/things', () => Response.json([]))
  return async () => (await router.answer(new Request('http://shop.test/api/things', { headers: { 'x-user': 'ana@example.com' } }))!).status
}

describe('rate limits of routes, across contexts', () => {
  test('two contexts on one cluster keep apart the counts of their limits of one name', async () => {
    const cluster = new MemoryCluster()
    const auth = context('auth', cluster)
    const boards = context('boards', cluster)

    expect([await auth(), await auth(), await boards()]).toEqual([200, 429, 200])
  })

  test('two instances of one context on one cluster share their counts, as instances behind a balancer do', async () => {
    const cluster = new MemoryCluster()
    const one = context('auth', cluster)
    const other = context('auth', cluster)

    expect([await one(), await other()]).toEqual([200, 429])
  })
})

const ok = () => new Response('ok')
const fresh = () => new RateLimits(new MemoryCluster(), 'shop', systemClock)

function from(ip: string, headers: Record<string, string> = {}) {
  const request = withParams(new Request('http://shop.test/api/things', { headers }), {})
  noteRequest(request, ip, 0)
  return request
}

describe('rateLimited', () => {
  test('within its limits, the answer says the closest one; past one, TooManyRequests', async () => {
    const all = fresh()
    const route = rateLimited(ok, [{ limit: all.define('api.calls', { limit: 5, windowMs: 60_000 }) }, { limit: all.define('thing.list', { limit: 2, windowMs: 60_000 }) }])

    const first = await route(from('1.1.1.1'))
    await route(from('1.1.1.1'))

    expect([first.headers.get('ratelimit-limit'), first.headers.get('ratelimit-remaining')]).toEqual(['2', '1'])
    await expect(route(from('1.1.1.1'))).rejects.toThrow(TooManyRequests)
  })

  test('its own is taken first: one it refuses counts against none above it', async () => {
    const all = fresh()
    const api = all.define('api.calls', { limit: 5, windowMs: 60_000 })
    const route = rateLimited(ok, [{ limit: api }, { limit: all.define('thing.list', { limit: 1, windowMs: 60_000 }) }])

    await route(from('1.1.1.1'))
    await expect(route(from('1.1.1.1'))).rejects.toThrow(TooManyRequests)

    expect((await api.take('ip:1.1.1.1')).remaining).toBe(3)
  })

  test('counts each one signed in on their own, and by the address whoever is not', async () => {
    const route = rateLimited(ok, [{ limit: fresh().define('thing.list', { limit: 1, windowMs: 60_000 }) }])

    await runAsActor({ userId: 'ana' }, () => route(from('1.1.1.1')))
    await expect(runAsActor({ userId: 'ana' }, () => route(from('2.2.2.2')))).rejects.toThrow(TooManyRequests)
    await runAsActor({ userId: 'bea' }, () => route(from('1.1.1.1')))
    await route(from('1.1.1.1'))
    await expect(route(from('1.1.1.1'))).rejects.toThrow(TooManyRequests)
  })

  test('by ip counts the address even when someone is signed in', async () => {
    const route = rateLimited(ok, [{ limit: fresh().define('thing.list', { limit: 1, windowMs: 60_000 }), by: 'ip' }])

    await runAsActor({ userId: 'ana' }, () => route(from('1.1.1.1')))
    await expect(runAsActor({ userId: 'bea' }, () => route(from('1.1.1.1')))).rejects.toThrow(TooManyRequests)
  })

  test('a key of the route\'s own counts by it, and none leaves the request out', async () => {
    const route = rateLimited(ok, [{ limit: fresh().define('session.signIn', { limit: 1, windowMs: 60_000 }), by: request => request.headers.get('x-email') }])

    await route(from('1.1.1.1', { 'x-email': 'ana@example.com' }))
    await expect(route(from('2.2.2.2', { 'x-email': 'ana@example.com' }))).rejects.toThrow(TooManyRequests)
    await route(from('1.1.1.1', { 'x-email': 'bea@example.com' }))
    const unkeyed = await route(from('1.1.1.1'))
    expect(unkeyed.headers.has('ratelimit-limit')).toBe(false)
  })

  test('whoever has no address known is counted as one unknown address', async () => {
    const route = rateLimited(ok, [{ limit: fresh().define('thing.list', { limit: 1, windowMs: 60_000 }) }])
    const unknown = () => withParams(new Request('http://shop.test/api/things'), {})

    await route(unknown())
    await expect(route(unknown())).rejects.toThrow(TooManyRequests)
  })
})
