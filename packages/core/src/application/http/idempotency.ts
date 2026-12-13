import { findCurrentActor } from '../../domain/actor/find-current-actor/find-current-actor'
import type { Clock }       from '../../domain/clock/clock'
import { ConflictError }    from '../../domain/errors/conflict-error/conflict-error'
import { DuplicateValue }   from '../../domain/errors/duplicate-value/duplicate-value'
import { KnownError }       from '../../domain/errors/known-error/known-error'
import { StaleVersion }     from '../../domain/errors/stale-version/stale-version'
import type { Records }     from '../../domain/repository/records/records'
import { bodyBeforeRoute }  from './body'
import type { HttpRoute }   from './router/route-options'

/** Whether a router's POSTs are idempotent: true, or how long their first answers are kept. */
export type Idempotency = true | {
  ttlMs?: number
}

/** A POST's first answer, kept by its Idempotency-Key. */
export type KeptAnswer = {
  id: string
  version: number
  bodyHash: string
  status: number
  headers: string
  body: string
  expiresAt: string
}

export class IdempotencyKeyReused extends KnownError {
  readonly kind = 'unprocessable'
  readonly code = 'idempotency_key_reused'
  constructor() {
    super('This Idempotency-Key was sent before with another body')
  }
}

export class IdempotencyKeyInUse extends ConflictError {
  readonly code = 'idempotency_key_in_use'
  constructor() {
    super('Another request with this Idempotency-Key is still in progress')
  }
}

export class IdempotencyAnswerNotKept extends ConflictError<{ status: number }> {
  readonly code = 'idempotency_answer_not_kept'
  constructor(status: number) {
    super(`The request with this Idempotency-Key was done (${status}), but its answer was not kept (too long, or a stream): it is not done again`, { status })
  }
}

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE
const KEPT_BYTES = 1024 * 1024

/** Statuses whose answers have no body. */
const NO_BODY = new Set([101, 204, 205, 304])

const KEPT_HEADERS = new Set([
  'content-type', 'content-encoding', 'content-language', 'content-disposition', 'content-location',
  'location', 'etag', 'last-modified', 'link', 'cache-control', 'vary', 'retry-after',
])

/** How a kept answer's headers and body are stored. */
type Stored = { headers: [string, string][], body: 'base64' | 'not kept' }

const purgedAt = new WeakMap<Records<KeptAnswer>, number>()

export type IdempotentOptions = { keys: Records<KeptAnswer>, clock: Clock, ttlMs?: number }

/**
 * A route that, sent again with the same Idempotency-Key by the same person, gives its first answer and does nothing
 * again: one of another body is refused, one still in progress too. What fails is not kept, and an answer too long, or
 * a stream of events, is done once and not given again.
 */
export function idempotent(route: HttpRoute, { keys, clock, ttlMs = DAY }: IdempotentOptions): HttpRoute {
  const time = () => clock.now().getTime()
  const at = (ms: number) => new Date(ms).toISOString()

  return async request => {
    const key = request.headers.get('idempotency-key')
    const actor = findCurrentActor()
    if (!key || !actor) {
      return route(request)
    }
    const id = sha256(JSON.stringify([actor.userId, new URL(request.url).pathname, key]))
    const bodyHash = sha256(await bodyBeforeRoute(request))

    const started = time()
    if (started - (purgedAt.get(keys) ?? 0) >= MINUTE) {
      purgedAt.set(keys, started)
      await keys.deleteMany({ expiresAt: { lte: at(started) } })
    }

    const [found] = await keys.find({ id })
    if (found && Date.parse(found.expiresAt) > started) {
      if (found.bodyHash !== bodyHash) {
        throw new IdempotencyKeyReused()
      }
      if (found.status === 0) {
        throw new IdempotencyKeyInUse()
      }
      return replay(found)
    }
    const taken = { bodyHash, status: 0, headers: '[]', body: '', expiresAt: at(started + Math.min(MINUTE, ttlMs)) }
    try {
      if (found) {
        await keys.update(id, found.version, taken)
      } else {
        await keys.insert({ id, ...taken })
      }
    } catch (error) {
      throw error instanceof StaleVersion || error instanceof DuplicateValue ? new IdempotencyKeyInUse() : error
    }
    const version = found ? found.version + 1 : 1
    const release = () => stillOurs(() => keys.delete(id, version))

    let response: Response
    let read: Awaited<ReturnType<typeof bytesUpTo>>
    try {
      response = await route(request)
      if (response.status >= 500) {
        await release()
        return response
      }
      const type = (response.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase()
      read = type === 'text/event-stream' ? { whole: response } : await bytesUpTo(response, KEPT_BYTES)
    } catch (error) {
      await release()
      throw error
    }
    const keep = (stored: Stored, body: string) =>
      stillOurs(() => keys.update(id, version, { status: response.status, headers: JSON.stringify(stored), body, expiresAt: at(time() + ttlMs) }))
    const stored = { headers: keptHeaders(response.headers) }
    if ('whole' in read) {
      await keep({ ...stored, body: 'not kept' }, '')
      return read.whole
    }
    await keep({ ...stored, body: 'base64' }, read.bytes.toBase64())
    return new Response(NO_BODY.has(response.status) ? null : read.bytes, { status: response.status, statusText: response.statusText, headers: response.headers })
  }
}

/** The headers that describe an answer, kept with it: never a cookie, which was the first caller's alone. */
const keptHeaders = (headers: Iterable<[string, string]>) => [...headers].filter(([name]) => KEPT_HEADERS.has(name.toLowerCase()))

const sha256 = (data: string | Uint8Array) => new Bun.CryptoHasher('sha256').update(data).digest('hex')

/** A write that someone else got to first is let go: the key is theirs now. */
async function stillOurs(write: () => Promise<void>): Promise<void> {
  try {
    await write()
  } catch (error) {
    if (!(error instanceof StaleVersion)) {
      throw error
    }
  }
}

/** The kept answer, given again. */
function replay(answer: KeptAnswer): Response {
  const stored = JSON.parse(answer.headers) as Stored
  if (stored.body === 'not kept') {
    throw new IdempotencyAnswerNotKept(answer.status)
  }
  const body = Uint8Array.fromBase64(answer.body)
  return new Response(NO_BODY.has(answer.status) ? null : body, { status: answer.status, headers: [...keptHeaders(stored.headers), ['idempotent-replayed', 'true']] })
}

/** An answer's bytes if they are `max` at most; else the whole answer again, what was read of it first. */
async function bytesUpTo(response: Response, max: number): Promise<{ bytes: Uint8Array<ArrayBuffer> } | { whole: Response }> {
  if (!response.body) {
    return { bytes: new Uint8Array() }
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    chunks.push(value)
    total += value.byteLength
    if (total > max) {
      const rest = new ReadableStream<Uint8Array>({
        start: controller => chunks.forEach(chunk => controller.enqueue(chunk)),
        pull: async controller => {
          const next = await reader.read()
          if (next.done) {
            controller.close()
          } else {
            controller.enqueue(next.value)
          }
        },
        cancel: reason => reader.cancel(reason),
      })
      return { whole: new Response(rest, { status: response.status, statusText: response.statusText, headers: response.headers }) }
    }
  }
  const bytes = new Uint8Array(total)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.byteLength
  }
  return { bytes }
}
