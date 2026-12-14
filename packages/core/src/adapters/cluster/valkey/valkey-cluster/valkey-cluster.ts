import { RedisClient }       from 'bun'
import type { RedisOptions } from 'bun'
// --------------------------------------------------------
import type { Cluster }      from '../../../../application/cluster/cluster'
import { log }               from '../../../../application/platform/log/log'

const INCREMENT = `local value = redis.call('INCRBY', KEYS[1], ARGV[1])
redis.call('PEXPIRE', KEYS[1], ARGV[2])
return value`
const RECONNECT_FIRST_MS = 50
const RECONNECT_MOST_MS = 2000

type Listener = (message: string) => void
type Channel = { listeners: Set<Listener>, missed: Set<() => void>, hear: Listener, dispatch: Listener, subscribed: Promise<unknown> }

export class ValkeyCluster implements Cluster {

  private readonly client: RedisClient
  private listening: Promise<RedisClient> | null = null
  private readonly channels = new Map<string, Channel>()
  private closing = false
  /** What its channels begin with in Valkey: its database's number and a ':', none on database 0. */
  private readonly wire: string

  constructor(url?: string, options?: RedisOptions) {
    this.client = this.heal(new RedisClient(url, options))
    const database = databaseOf(url ?? process.env.VALKEY_URL ?? process.env.REDIS_URL)
    this.wire = database > 0 ? `${database}:` : ''
  }

  async count(key: string): Promise<number> {
    return Number(await this.client.get(key) ?? 0)
  }

  async increment(key: string, by: number, ttlMs: number): Promise<number> {
    return Number(await this.client.send('EVAL', [INCREMENT, '1', key, String(by), String(Math.max(1, Math.ceil(ttlMs)))]))
  }

  async forget(key: string): Promise<void> {
    await this.client.del(key)
  }

  async publish(channel: string, message = ''): Promise<void> {
    await this.channels.get(channel)?.subscribed
    await this.client.publish(this.wire + channel, message)
  }

  subscribe(channel: string, listener: (message: string) => void, missed?: () => void): () => void {
    const each = (message: string) => listener(message)
    const lost = () => missed?.()
    const known = this.channels.get(channel) ?? this.listen(channel)
    known.listeners.add(each)
    known.missed.add(lost)
    return () => {
      known.listeners.delete(each)
      known.missed.delete(lost)
      if (known.listeners.size === 0 && this.channels.get(channel) === known) {
        this.channels.delete(channel)
        void Promise.all([this.subscriber(), known.subscribed]).then(([subscriber]) => subscriber.unsubscribe(this.wire + channel, known.dispatch)).catch((error: unknown) => {
          if (!this.closing) {
            log.error(`[ValkeyCluster] could not unsubscribe from ${channel}`, { channel, error })
          }
        })
      }
    }
  }

  async close(): Promise<void> {
    this.closing = true
    this.channels.clear()
    const listening = this.listening
    this.listening = null
    this.client.close()
    if (listening) {
      (await listening.catch(() => null))?.close()
    }
  }

  private listen(channel: string): Channel {
    const known: Channel = {
      listeners: new Set(),
      missed: new Set(),
      hear: (message: string) => {
        for (const listener of [...known.listeners]) {
          try {
            listener(message)
          } catch (error) {
            log.error(`[ValkeyCluster] a listener of ${channel} failed`, { channel, error })
          }
        }
      },
      dispatch: (message: string) => known.hear(message),
      subscribed: Promise.resolve(),
    }
    known.subscribed = this.subscriber().then(subscriber => subscriber.subscribe(this.wire + channel, known.dispatch)).catch((error: unknown) => {
      log.error(`[ValkeyCluster] could not subscribe to ${channel}`, { channel, error })
    })
    this.channels.set(channel, known)
    return known
  }

  private heal(client: RedisClient): RedisClient {
    let healing = false
    client.onclose = (error: Error) => {
      if (this.closing || healing) {
        return
      }
      healing = true
      log.warn('[ValkeyCluster] lost its connection, connecting again', { error })
      void (async () => {
        for (let wait = RECONNECT_FIRST_MS; !this.closing && !client.connected; wait = Math.min(wait * 2, RECONNECT_MOST_MS)) {
          await Bun.sleep(wait)
          if (!this.closing && !client.connected) {
            await client.connect().catch(() => {})
          }
        }
        healing = false
        if (this.closing) {
          client.close()
        }
      })()
    }
    return client
  }

  /** `again` when its connection came back, rather than made the first time: what was published while it was away is lost. */
  private resubscribe(subscriber: RedisClient, again: boolean): void {
    for (const [channel, known] of this.channels) {
      known.subscribed = known.subscribed.then(async () => {
        if (this.channels.get(channel) !== known) {
          return
        }
        const before = known.dispatch
        const dispatch = (message: string) => known.hear(message)
        await subscriber.subscribe(this.wire + channel, dispatch)
        known.dispatch = dispatch
        await subscriber.unsubscribe(this.wire + channel, before)
        for (const lost of again ? [...known.missed] : []) {
          try {
            lost()
          } catch (error) {
            log.error(`[ValkeyCluster] a listener of ${channel} failed`, { channel, error })
          }
        }
      }).catch((error: unknown) => {
        log.error(`[ValkeyCluster] could not subscribe again to ${channel}`, { channel, error })
      })
    }
  }

  private subscriber(): Promise<RedisClient> {
    return this.listening ??= this.client.duplicate().then(subscriber => {
      let again = subscriber.connected
      subscriber.onconnect = () => {
        this.resubscribe(subscriber, again)
        again = true
      }
      return this.heal(subscriber)
    })
  }
}

/**
 * The number of the database a URL names, as `redis://host:6379/2`: 0 without one. Valkey's keys are kept apart by
 * database, its channels are not: a cluster's begin with its number, so two apps on one Valkey never hear each other.
 */
function databaseOf(url: string | undefined): number {
  const path = URL.parse(url ?? '')?.pathname.slice(1) ?? ''
  return /^\d+$/.test(path) ? Number(path) : 0
}
