import { createHash }      from 'node:crypto'
// --------------------------------------------------------
import type { Clock }      from '../../../domain/clock/clock'
import { TooManyRequests } from '../../../domain/errors/errors'
import type { Cluster }    from '../../cluster/cluster'

export type RateLimitTake = {
  allowed: boolean
  limit: number
  remaining: number
  retryAfterMs: number
}

export type RateLimitRule = {
  limit: number
  windowMs: number
}

/**
 * A rate limit of a context, `<module>.<name>`: a sliding window, which counts the takes of the window in progress and
 * as many of the one before as it still overlaps. It counts in the platform's cluster, which every instance shares, by
 * a hash of its context, its name and the key: never the key itself, which may be an email.
 */
export class RateLimit {

  constructor(
    readonly name: string,
    readonly rule: RateLimitRule,
    private readonly cluster: Cluster,
    private readonly context: string,
    private readonly clock: Clock,
  ) {
    if (!Number.isInteger(rule.limit) || rule.limit < 1) {
      throw new Error(`A rate limit's limit is a whole number from 1: ${rule.limit}`)
    }
    if (!Number.isInteger(rule.windowMs) || rule.windowMs < 1) {
      throw new Error(`A rate limit's window is a whole number of milliseconds from 1: ${rule.windowMs}`)
    }
  }

  /** One more take of a key; past the limit, it is TooManyRequests, saying how long to wait, and it is not counted. */
  async take(key: string): Promise<RateLimitTake> {
    const { limit, windowMs } = this.rule
    const now = this.clock.now().getTime()
    const [current, before] = this.keysOf(key, now)
    const ttl = 2 * windowMs
    const previous = await this.cluster.count(before)
    const count = await this.cluster.increment(current, 1, ttl) - 1
    const elapsed = now % windowMs
    const used = previous * (1 - elapsed / windowMs) + count
    if (used + 1 <= limit) {
      return { allowed: true, limit, remaining: Math.floor(limit - used - 1), retryAfterMs: 0 }
    }
    await this.cluster.increment(current, -1, ttl)
    const wait = count >= limit
      ? windowMs - elapsed + windowMs * (1 - (limit - 1) / count)
      : windowMs * (1 - (limit - 1 - count) / previous) - elapsed
    throw new TooManyRequests(this.name, Math.max(1, Math.ceil(wait)))
  }

  /** Starts a key afresh. */
  async forget(key: string): Promise<void> {
    await Promise.all(this.keysOf(key, this.clock.now().getTime()).map(each => this.cluster.forget(each)))
  }

  /** The keys of the window `now` is in, and of the one before. */
  private keysOf(key: string, now: number): [string, string] {
    const { windowMs } = this.rule
    const id = createHash('sha256').update(`${this.context}:${this.name}:${key}`).digest('hex')
    const start = Math.floor(now / windowMs) * windowMs
    return [`newt:rate-limit:${id}:${start}`, `newt:rate-limit:${id}:${start - windowMs}`]
  }
}

/** `<module>.<name>`. */
const NAME = /^[a-z][A-Za-z0-9]*\.[a-z][A-Za-z0-9]*$/

export class RateLimits {

  private readonly limits = new Map<string, RateLimit>()

  constructor(private readonly cluster: Cluster, private readonly context: string, private readonly clock: Clock) {}

  define(name: string, rule: RateLimitRule): RateLimit {
    if (!NAME.test(name)) {
      throw new Error(`A rate limit is named <module>.<name>, as session.signIn: ${name}`)
    }
    if (this.limits.has(name)) {
      throw new Error(`Rate limit ${name} is defined twice`)
    }
    const limit = new RateLimit(name, rule, this.cluster, this.context, this.clock)
    this.limits.set(name, limit)
    return limit
  }
}
