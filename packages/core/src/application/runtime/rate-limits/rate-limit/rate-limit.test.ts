import { describe }        from 'bun:test'
import { expect }          from 'bun:test'
import { test }            from 'bun:test'
// --------------------------------------------------------
import { TooManyRequests } from '../../../../domain/errors/too-many-requests/too-many-requests'
import { MemoryCluster }   from '../../../cluster/memory-cluster/memory-cluster'
import { TestClock }       from '../../../testing/test-clock/test-clock'
import { RateLimit }       from './rate-limit'

const MINUTE = 60_000
const AT = '2026-01-01T10:00:00.000Z'

function rateLimit({ limit = 3, cluster = new MemoryCluster(), context = 'auth', name = 'session.signIn' } = {}) {
  const clock = new TestClock(AT)
  return { limit: new RateLimit(name, { limit, windowMs: MINUTE }, cluster, context, clock), clock }
}

/** How long a refused take says to wait, in seconds: 0 if it went through. */
async function waitOf(limit: RateLimit, key = 'ana'): Promise<number> {
  try {
    await limit.take(key)
    return 0
  } catch (error) {
    expect(error).toBeInstanceOf(TooManyRequests)
    return (error as TooManyRequests).params.retryAfterSeconds
  }
}

async function takes(limit: RateLimit, times: number, key = 'ana'): Promise<void> {
  for (let i = 0; i < times; i++) {
    await limit.take(key)
  }
}

describe('RateLimit', () => {
  test('lets a key through up to its limit, saying what is left', async () => {
    const { limit } = rateLimit()

    expect(await limit.take('ana')).toEqual({ allowed: true, limit: 3, remaining: 2, retryAfterMs: 0 })
    expect((await limit.take('ana')).remaining).toBe(1)
    expect((await limit.take('ana')).remaining).toBe(0)
  })

  test('takes a whole limit and a whole window, each from 1', () => {
    const cluster = new MemoryCluster()
    const clock = new TestClock(AT)

    expect(() => new RateLimit('session.signIn', { limit: 0, windowMs: MINUTE }, cluster, 'auth', clock)).toThrow("A rate limit's limit is a whole number from 1: 0")
    expect(() => new RateLimit('session.signIn', { limit: 1.5, windowMs: MINUTE }, cluster, 'auth', clock)).toThrow('limit')
    expect(() => new RateLimit('session.signIn', { limit: 5, windowMs: 0 }, cluster, 'auth', clock)).toThrow("A rate limit's window is a whole number of milliseconds from 1: 0")
  })

  test('a full window by itself waits for the next, until enough of it has slid away', async () => {
    const { limit, clock } = rateLimit({ limit: 10 })
    await takes(limit, 10)

    clock.advance(30_000)

    expect(await waitOf(limit)).toBe(36)
  })

  test('only the one before in the way waits until enough of it has slid away, a second at least', async () => {
    const { limit, clock } = rateLimit({ limit: 10 })
    await takes(limit, 10)
    clock.advance(MINUTE + 30_000)
    await takes(limit, 5)

    expect(await waitOf(limit)).toBe(6)
    clock.advance(6_000 - 1)
    expect(await waitOf(limit)).toBe(1)
  })

  test('a take refused is not counted: once enough slid away, one more goes through', async () => {
    const { limit, clock } = rateLimit()
    await takes(limit, 3)
    clock.advance(1_000)
    for (let i = 0; i < 5; i++) {
      await waitOf(limit)
    }

    clock.advance(await waitOf(limit) * 1000)

    expect(await waitOf(limit)).toBe(0)
  })

  test('counts the window before as much as it still overlaps, and forgets both once a whole one went by', async () => {
    const { limit, clock } = rateLimit()
    await takes(limit, 3)

    clock.advance(MINUTE)
    expect(await waitOf(limit)).toBeGreaterThan(0)
    clock.advance(MINUTE / 2)
    expect(await waitOf(limit)).toBe(0)
    clock.advance(2 * MINUTE)
    expect((await limit.take('ana')).remaining).toBe(2)
  })

  test('forgetting a key starts it afresh', async () => {
    const { limit } = rateLimit()
    await takes(limit, 3)

    await limit.forget('ana')

    expect((await limit.take('ana')).remaining).toBe(2)
  })

  test('keeps each key apart, and each context\'s and each limit\'s, on one cluster', async () => {
    const cluster = new MemoryCluster()
    const auth = rateLimit({ cluster }).limit
    await takes(auth, 3)

    expect(await waitOf(auth, 'bea')).toBe(0)
    expect(await waitOf(rateLimit({ cluster, context: 'shop' }).limit)).toBe(0)
    expect(await waitOf(rateLimit({ cluster, name: 'session.other' }).limit)).toBe(0)
    expect(await waitOf(auth)).toBeGreaterThan(0)
  })

  test('takes side by side never let more through than the limit', async () => {
    const { limit } = rateLimit()

    const waits = await Promise.all(Array.from({ length: 20 }, () => waitOf(limit)))

    expect(waits.filter(wait => wait === 0)).toHaveLength(3)
  })

  test('never keeps the key itself: it may be an email', async () => {
    const cluster = new MemoryCluster()
    const keys: string[] = []
    const increment = cluster.increment.bind(cluster)
    cluster.increment = (key, by, ttlMs) => (keys.push(key), increment(key, by, ttlMs))

    await rateLimit({ cluster }).limit.take('ana@example.com')

    expect(keys).toEqual([expect.stringMatching(/^newt:rate-limit:[0-9a-f]{64}:\d+$/)])
  })
})
