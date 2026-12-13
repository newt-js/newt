import { MalformedBody }        from './errors'
import { PayloadTooLarge }      from './errors'
import { UnsupportedMediaType } from './errors'
import { toErrorResponse }      from './errors'
import type { HttpRequest }     from './request'
import type { ErrorHandler }    from './router/route-options'
import type { HttpRoute }       from './router/route-options'

/** What `bodyBeforeRoute` reads of a body held by `limitBody`, which a copy of it cannot. */
const bodyReads = new WeakMap<Request, () => Promise<Uint8Array<ArrayBuffer>>>()

const nativeBody = Object.getOwnPropertyDescriptor(Request.prototype, 'body')!.get!
const nativeUsed = Object.getOwnPropertyDescriptor(Request.prototype, 'bodyUsed')!.get!

/**
 * A route that answers its errors with `onError`: its body held to `maxBodyBytes`, read as JSON only when it says it is,
 * and a body that cannot be read as what was asked for a MalformedBody.
 */
export function handle(route: HttpRoute, onError: ErrorHandler = toErrorResponse, maxBodyBytes?: number) {
  return async (request: HttpRequest): Promise<Response> => {
    try {
      if (maxBodyBytes !== undefined) {
        limitBody(request, maxBodyBytes)
      }
      const json = request.json.bind(request)
      const formData = request.formData.bind(request)
      Object.defineProperty(request, 'json', {
        value: async () => {
          if (!isJson(request.headers.get('content-type'))) {
            throw new UnsupportedMediaType()
          }
          return json().catch(error => {
            throw error instanceof SyntaxError ? new MalformedBody(error) : error
          })
        },
        configurable: true,
      })
      Object.defineProperty(request, 'formData', {
        value: async () => {
          if (request.bodyUsed) {
            return formData()
          }
          return formData().catch(error => {
            throw error instanceof PayloadTooLarge ? error : new MalformedBody(error)
          })
        },
        configurable: true,
      })
      return await route(request)
    } catch (error) {
      return onError(error, request)
    }
  }
}

/** A request's bytes, read before its route, which can still read them. */
export function bodyBeforeRoute(request: Request): Promise<Uint8Array<ArrayBuffer>> {
  const read = bodyReads.get(request)
  if (read) {
    return read()
  }
  return request.body ? request.clone().arrayBuffer().then(buffer => new Uint8Array(buffer)) : Promise.resolve(new Uint8Array())
}

function isJson(contentType: string | null): boolean {
  const type = contentType?.split(';')[0]!.trim().toLowerCase() ?? ''
  return type === 'application/json' || (type.startsWith('application/') && type.endsWith('+json'))
}

function keepingParams(request: Request, copy: Request): Request {
  for (const name of ['params', 'cookies']) {
    const own = Object.getOwnPropertyDescriptor(request, name)
    if (own) {
      Object.defineProperty(copy, name, own)
    }
  }
  return copy
}

/** Holds a request's body to `max` bytes: at once by its length, else as it is read, however it is read. */
export function limitBody(request: Request, max: number): void {
  const length = Number(request.headers.get('content-length') ?? '')
  if (length > max) {
    throw new PayloadTooLarge(max)
  }
  if (request.headers.has('content-length')) {
    return
  }
  const nativeClone = request.clone.bind(request) as () => Request
  let original = nativeBody.call(request) as ReadableStream<Uint8Array> | null
  if (!original) {
    return
  }
  let read: Promise<Uint8Array<ArrayBuffer>> | null = null
  let used = false
  let stream: ReadableStream<Uint8Array> | null = null
  let limited: ReadableStream<Uint8Array> | null = null
  const bytes = () => (read ??= readUpTo(limited ?? original!, max))
  bodyReads.set(request, bytes)
  const once = <T>(as: (bytes: Uint8Array<ArrayBuffer>) => T | Promise<T>) => async (): Promise<T> => {
    if (used) {
      throw new TypeError('Body already used')
    }
    used = true
    return as(await bytes())
  }
  const contentType = request.headers.get('content-type') ?? ''
  const asResponse = (body: Uint8Array<ArrayBuffer>) => new Response(body, { headers: { 'content-type': contentType } })
  const methods = {
    bytes: once(body => body),
    arrayBuffer: once(body => body.buffer),
    text: once(body => new TextDecoder().decode(body)),
    json: once(body => JSON.parse(new TextDecoder().decode(body)) as unknown),
    blob: once(body => asResponse(body).blob()),
    formData: once(body => asResponse(body).formData()),
  }
  for (const [name, value] of Object.entries(methods)) {
    Object.defineProperty(request, name, { value, configurable: true })
  }
  Object.defineProperty(request, 'bodyUsed', { get: () => used || (!read && (nativeUsed.call(request) as boolean)), configurable: true })
  Object.defineProperty(request, 'body', {
    get: () => {
      if (!read) {
        return (limited ??= limitedStream(original!, max))
      }
      const bytesRead = read
      return (stream ??= streamOf(bytesRead, () => {
        used = true
      }))
    },
    configurable: true,
  })
  Object.defineProperty(request, 'clone', {
    value: () => {
      if (limited && !read && !used) {
        const [mine, theirs] = limited.tee()
        limited = mine
        return keepingParams(request, new Request(request.url, { method: request.method, headers: request.headers, body: theirs, duplex: 'half' } as RequestInit))
      }
      if (!read || used) {
        const copy = nativeClone()
        original = nativeBody.call(request) as ReadableStream<Uint8Array> | null
        return keepingParams(request, copy)
      }
      return keepingParams(request, new Request(request.url, { method: request.method, headers: request.headers, body: streamOf(read) }))
    },
    configurable: true,
  })
}

function limitedStream(body: ReadableStream<Uint8Array>, max: number): ReadableStream<Uint8Array> {
  let total = 0
  return body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform: (chunk, controller) => {
      total += chunk.byteLength
      if (total > max) {
        controller.error(new PayloadTooLarge(max))
        return
      }
      controller.enqueue(chunk)
    },
  }))
}

async function readUpTo(body: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = []
  let total = 0
  for await (const chunk of body) {
    total += chunk.byteLength
    if (total > max) {
      throw new PayloadTooLarge(max)
    }
    chunks.push(chunk)
  }
  const all = new Uint8Array(total)
  let at = 0
  for (const chunk of chunks) {
    all.set(chunk, at)
    at += chunk.byteLength
  }
  return all
}

function streamOf(read: Promise<Uint8Array>, onRead = () => {}): ReadableStream<Uint8Array> {
  return new ReadableStream({
    pull: async controller => {
      onRead()
      controller.enqueue(await read)
      controller.close()
    },
  }, { highWaterMark: 0 })
}
