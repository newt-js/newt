import { findCurrentActor }    from '../../../domain/actor/actor'
import type { Clock }          from '../../../domain/clock/clock'
import { clockScope }          from '../../../domain/clock/clock'
import type { EventBus }       from '../../../domain/events/event-bus'
import type { EventHandler }   from '../../../domain/events/event-bus'
import type { Subscription }   from '../../../domain/events/event-bus'
import type { EventRecord }    from '../../../domain/events/event/event-record'
import type { Json }           from '../../../domain/events/event/event-record'
import type { PublishedEvent } from '../../../domain/events/event/event-record'
import { ContextRegistry }     from '../../../domain/registry/context-registry/context-registry'
import { uuidV7 }              from '../../../domain/value-objects/uuid/uuid-v7/uuid-v7'
import type { Database }       from '../../database/database'
import { log }                 from '../../platform/log/log'
import { detached }            from '../../platform/platform-scope/platform-scope'
import { platformScope }       from '../../platform/platform-scope/platform-scope'
import { Platform }            from '../../platform/platform/platform'
import { Worker }              from '../../runtime/worker/worker'
import { eventNameMatches }    from '../../runtime/worker/worker'

export type ContextBusParts = {
  name: string
  database: Database
  worker: Worker
  registry: ContextRegistry
  platform: Platform
  clock: Clock
}

/** The channel of a context's cluster where its instances tell each other of new jobs. */
export function jobsChannel(context: string): string {
  return `newt:jobs:${context}`
}

/** The channel of a context's cluster where its instances tell each other the events their broadcast subscriptions hear. */
export function eventsChannel(context: string): string {
  return `newt:events:${context}`
}

/** The most bytes a message of events holds: the events of one commit that do not fit go in the next, and one bigger goes alone. */
const MESSAGE_MOST_BYTES = 256 * 1024

type InMemory = { pattern: string, handler: EventHandler, when?: ((payload: Json) => boolean) | undefined, missed?: (() => void) | undefined }

export class ContextBus implements EventBus {

  private inMemory: InMemory[] = []
  private broadcast: InMemory[] = []
  private unsent: string[] = []
  private closed = false
  /** Who it is among the instances: what it tells carries it, and it skips what it hears with it. */
  private readonly id = crypto.randomUUID()
  private readonly unhear: () => void

  constructor(private readonly parts: ContextBusParts) {
    this.unhear = parts.platform.cluster.subscribe(eventsChannel(parts.name), message => platformScope.run(parts.platform, () => this.heard(message)), () => this.lost())
  }

  async publish(event: EventRecord): Promise<void> {
    const { database, worker } = this.parts
    const told: PublishedEvent = {
      id: event.id ?? uuidV7(),
      name: event.name,
      payload: event.payload,
      occurredAt: event.occurredAt,
      actor: event.actor !== undefined ? event.actor : findCurrentActor()?.userId ?? null,
    }
    const queues = await worker.enqueue(told)
    database.afterCommit(() => {
      this.run(this.inMemory, told)
      this.run(this.broadcast, told)
      this.tell(told)
      worker.wake()
      if (queues.length > 0) {
        this.parts.platform.cluster.publish(jobsChannel(this.parts.name)).catch((error: unknown) => {
          log.error('[EventBus] could not tell the instances of new jobs', { error })
        })
      }
    })
  }

  subscribe(pattern: string, handler: EventHandler, subscription: Subscription = { strategy: 'fire-and-forget' }): () => void {
    const { worker, registry } = this.parts
    const { when } = subscription
    let unsubscribe: () => void
    if (subscription.strategy === 'handler') {
      unsubscribe = worker.register(subscription.queue, pattern, handler, subscription.attempts, when)
    } else if (subscription.strategy === 'broadcast') {
      const each: InMemory = { pattern, handler, when, missed: subscription.missed }
      this.broadcast.push(each)
      unsubscribe = () => {
        this.broadcast = this.broadcast.filter(other => other !== each)
      }
    } else {
      const each: InMemory = { pattern, handler, when }
      this.inMemory.push(each)
      unsubscribe = () => {
        this.inMemory = this.inMemory.filter(other => other !== each)
      }
    }
    const forget = registry.subscription(subscription.strategy === 'handler'
      ? { event: pattern, strategy: 'handler', queue: subscription.queue, attempts: subscription.attempts ?? null, filtered: when !== undefined }
      : { event: pattern, strategy: subscription.strategy, queue: null, attempts: null, filtered: null })
    return () => {
      forget()
      unsubscribe()
    }
  }

  /** It no longer hears what the other instances tell. */
  close(): void {
    this.closed = true
    this.unhear()
  }

  /**
   * Tells the other instances an event, as JSON now, with the others of its commit: they go together once its callbacks
   * have run. Whatever a subscription here does to its payload later, the others are told it as it was. This one ran its
   * own already: a message that cannot be sent is missed by the others only.
   */
  private tell(event: PublishedEvent): void {
    try {
      this.unsent.push(JSON.stringify(event))
    } catch (error) {
      platformScope.run(this.parts.platform, () => log.error(`[EventBus] could not tell the instances of '${event.name}'`, { event: event.name, error }))
      return
    }
    if (this.unsent.length > 1) {
      return
    }
    queueMicrotask(() => platformScope.run(this.parts.platform, () => {
      const events = this.unsent
      this.unsent = []
      for (const message of messagesOf(this.id, events)) {
        this.parts.platform.cluster.publish(eventsChannel(this.parts.name), message).catch((error: unknown) => {
          if (!this.closed) {
            log.error('[EventBus] could not tell the instances of events', { error })
          }
        })
      }
    }))
  }

  /**
   * What another instance told: each event runs the broadcast subscriptions here it concerns. Without any, or told by
   * itself, it is not read. A message it cannot read may have carried events, so it is missed.
   */
  private heard(message: string): void {
    if (this.broadcast.length === 0 || message.startsWith(openingOf(this.id))) {
      return
    }
    let told: Told
    try {
      told = toldOf(message)
    } catch (error) {
      log.error('[EventBus] could not read the events an instance told', { error })
      this.lost()
      return
    }
    for (const event of told.events) {
      this.run(this.broadcast, event)
    }
  }

  /** This instance may have missed events the others told: each broadcast subscription that asked is told. */
  private lost(): void {
    for (const { pattern, missed } of this.broadcast) {
      if (missed) {
        this.later(async () => {
          try {
            missed()
          } catch (error) {
            log.error(`[EventBus] missed error for '${pattern}'`, { event: pattern, error })
          }
        })
      }
    }
  }

  private run(subscriptions: InMemory[], event: PublishedEvent): void {
    for (const { pattern, handler, when } of subscriptions) {
      if (!eventNameMatches(pattern, event.name)) {
        continue
      }
      this.later(async () => {
        try {
          if (when && !when(event.payload)) {
            return
          }
          await handler(event)
        } catch (error) {
          log.error(`[EventBus] handler error for '${event.name}'`, { event: event.name, error })
        }
      })
    }
  }

  /** Runs once what calls it is done, as no actor, with the platform and the clock of its context. */
  private later(fn: () => Promise<void>): void {
    void Promise.resolve().then(() => detached(() => platformScope.run(this.parts.platform, () => clockScope.run(this.parts.clock, fn))))
  }
}

/** What a message tells: the instance that told it, and its events. */
type Told = { from: string, events: PublishedEvent[] }

/**
 * Events, each as JSON, as the messages that carry them, in order, each with who tells them: `{ from, events }`, of at
 * most `MESSAGE_MOST_BYTES` unless one event alone is more.
 */
function messagesOf(from: string, events: string[]): string[] {
  const opening = `${openingOf(from)}"events":[`
  const closing = ']}'
  const empty = Buffer.byteLength(opening) + closing.length
  const messages: string[] = []
  let held: string[] = []
  let bytes = empty
  for (const json of events) {
    const size = Buffer.byteLength(json) + 1
    if (held.length > 0 && bytes + size > MESSAGE_MOST_BYTES) {
      messages.push(`${opening}${held.join(',')}${closing}`)
      held = []
      bytes = empty
    }
    held.push(json)
    bytes += size
  }
  if (held.length > 0) {
    messages.push(`${opening}${held.join(',')}${closing}`)
  }
  return messages
}

/** How every message an instance tells begins: who tells it comes first, so an instance knows its own before it reads it. */
function openingOf(from: string): string {
  return `{"from":${JSON.stringify(from)},`
}

/** What a message tells: it throws if it tells anything else. */
function toldOf(message: string): Told {
  const { from, events } = (JSON.parse(message) ?? {}) as Partial<Record<keyof Told, unknown>>
  if (typeof from !== 'string' || !Array.isArray(events) || !events.every(isPublished)) {
    throw new Error('A message of events is `{ from, events }`: who tells them, and events each with its id, name, payload, occurredAt and actor')
  }
  return { from, events }
}

function isPublished(value: unknown): value is PublishedEvent {
  const { id, name, payload, occurredAt, actor } = (value ?? {}) as Partial<Record<keyof PublishedEvent, unknown>>
  return typeof id === 'string' && typeof name === 'string' && payload !== undefined && typeof occurredAt === 'string' && (actor === null || typeof actor === 'string')
}
