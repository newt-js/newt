import type { Clock }         from '../../../../domain/clock/clock'
import type { Cluster }       from '../../../cluster/cluster'
import { RateLimit }          from '../rate-limit/rate-limit'
import type { RateLimitRule } from '../rate-limit/rate-limit'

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
