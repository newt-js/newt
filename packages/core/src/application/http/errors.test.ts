import { describe }             from 'bun:test'
import { expect }               from 'bun:test'
import { test }                 from 'bun:test'
import { z }                    from 'zod'
// --------------------------------------------------------
import { NoActor }              from '../../domain/actor/no-actor/no-actor'
import { InvalidEntity }        from '../../domain/entity/errors/invalid-entity/invalid-entity'
import { ConflictError }        from '../../domain/errors/conflict-error/conflict-error'
import { KnownError }           from '../../domain/errors/known-error/known-error'
import { TooManyRequests }      from '../../domain/errors/too-many-requests/too-many-requests'
import { UnauthorizedError }    from '../../domain/errors/unauthorized-error/unauthorized-error'
import { ValidationError }      from '../../domain/errors/validation-error/validation-error'
import { captureLines }         from '../platform/capture-lines/capture-lines'
import { CrossOriginRefused }   from './errors'
import { MalformedBody }        from './errors'
import { MethodNotAllowed }     from './errors'
import { NotSignedIn }          from './errors'
import { PayloadTooLarge }      from './errors'
import { RouteNotFound }        from './errors'
import { UnsupportedMediaType } from './errors'
import { statusOf }             from './errors'
import { toErrorResponse }      from './errors'
import { toOauthErrorResponse } from './errors'
import { HttpRouter }           from './router/http-router/http-router'

describe('the errors of HTTP', () => {
  test('each is a known error of its kind, with its code, message and params', () => {
    const errors = [
      new MalformedBody(new SyntaxError('bad')), new UnsupportedMediaType(), new PayloadTooLarge(1024), new MethodNotAllowed('PUT', '/api/things'),
      new RouteNotFound('GET', '/api/nothing'), new NotSignedIn(), new CrossOriginRefused(),
    ]

    expect(errors.map(error => [error.kind, error.code, error.message, error.params])).toEqual([
      ['validation', 'malformed_body', 'The body cannot be read as what was asked for', {}],
      ['unsupported_media_type', 'unsupported_media_type', 'The body is read as JSON: send it with content-type application/json', {}],
      ['too_large', 'payload_too_large', 'The body is longer than the 1024 bytes it may be', { maxBytes: 1024 }],
      ['method_not_allowed', 'method_not_allowed', '/api/things does not take PUT', { method: 'PUT', path: '/api/things' }],
      ['not_found', 'route_not_found', 'No route GET /api/nothing', { method: 'GET', path: '/api/nothing' }],
      ['unauthorized', 'not_signed_in', 'Sign in first', {}],
      ['forbidden', 'cross_origin_refused', 'A page of another origin may not send this', {}],
    ])
  })
})

describe('statusOf', () => {
  test('each kind of known error has its status', () => {
    const kinds = ['validation', 'unauthorized', 'forbidden', 'not_found', 'method_not_allowed', 'conflict', 'too_large', 'unsupported_media_type', 'unprocessable', 'too_many_requests']

    expect(kinds.map(statusOf)).toEqual([400, 401, 403, 404, 405, 409, 413, 415, 422, 429])
  })

  test('a kind it does not know has none', () => {
    expect(statusOf('weird')).toBeNull()
  })
})

class SlugTaken extends ConflictError<{ slug: string }> {
  readonly code = 'thing.slug_taken'
}

class Weird extends KnownError {
  readonly kind = 'weird'
  readonly code = 'weird'
}

describe('toErrorResponse', () => {
  test('a known error is the status of its kind, with its message, code and params', async () => {
    const response = toErrorResponse(new SlugTaken('Slug taken', { slug: 'a' }))

    expect([response.status, response.headers.get('retry-after')]).toEqual([409, null])
    expect(await response.json()).toEqual({ error: 'Slug taken', code: 'thing.slug_taken', params: { slug: 'a' } })
  })

  test('no one acting is a 401', async () => {
    const response = toErrorResponse(new NoActor())

    expect(response.status).toBe(401)
    expect(await response.json()).not.toHaveProperty('params')
  })

  test('one who ran into a rate limit is a 429 that says when to try again, in whole seconds', async () => {
    const response = toErrorResponse(new TooManyRequests('session.signIn', 1500))

    expect(response.status).toBe(429)
    expect(response.headers.get('retry-after')).toBe('2')
  })

  test('invalid input is a 400 with its issues', async () => {
    const parsed = z.object({ title: z.string() }).safeParse({})

    const response = toErrorResponse(parsed.error)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code: 'validation', issues: [expect.objectContaining({ path: ['title'] })] })
  })

  test('an entity that does not pass its schema is not the client\'s fault: a 500 that tells nothing', async () => {
    const parsed = z.object({ priceCents: z.number().min(0) }).safeParse({ priceCents: -5 })
    const log = captureLines()
    try {
      const response = toErrorResponse(new InvalidEntity('Product', 'p1', parsed.error!))

      expect(response.status).toBe(500)
      expect(await response.json()).toEqual({ error: 'Something went wrong', code: 'internal' })
    } finally {
      log.restore()
    }
  })

  test('a known error of a kind with no status is a 500 too', async () => {
    const log = captureLines()
    try {
      expect(toErrorResponse(new Weird('odd')).status).toBe(500)
    } finally {
      log.restore()
    }
  })

  test('anything else is a 500 that tells nothing about the inside, and is logged', async () => {
    const log = captureLines()
    try {
      const response = toErrorResponse(new Error('database file is locked'))

      expect(response.status).toBe(500)
      expect(JSON.stringify(await response.json())).not.toContain('locked')
      expect(log.said('error')).toEqual(['[http] unexpected error'])
    } finally {
      log.restore()
    }
  })
})

class CodeUsed extends ValidationError {
  readonly code = 'thing.code_used'
}

class Expired extends UnauthorizedError {
  readonly code = 'thing.expired'
}

describe('toOauthErrorResponse', () => {
  test('a known error becomes the OAuth error it is mapped to, with the status of its kind; one nobody mapped, the fallback', async () => {
    const mapped = toOauthErrorResponse(new CodeUsed('Used'), 'invalid_request', { 'thing.code_used': 'invalid_grant' })

    expect([mapped.status, await mapped.json()]).toEqual([400, { error: 'invalid_grant', error_description: 'Used' }])
    expect(await toOauthErrorResponse(new CodeUsed('Used'), 'invalid_request').json()).toMatchObject({ error: 'invalid_request' })
    expect(toOauthErrorResponse(new Expired('Expired'), 'invalid_request').status).toBe(401)
  })

  test('one who ran into a rate limit says when to try again', async () => {
    const response = toOauthErrorResponse(new TooManyRequests('token.exchange', 30_000), 'invalid_request', { too_many_requests: 'slow_down' })

    expect([response.status, response.headers.get('retry-after')]).toEqual([429, '30'])
    expect(await response.json()).toMatchObject({ error: 'slow_down' })
  })

  test('invalid input, or a body that cannot be read, is the fallback, a 400', async () => {
    const parsed = z.object({ code: z.string('Falta el código') }).safeParse({})
    const unreadable = await new Request('http://app.test', { method: 'POST', body: 'not json' }).json().catch(caught => caught)

    expect(await toOauthErrorResponse(parsed.error, 'invalid_client_metadata').json()).toEqual({ error: 'invalid_client_metadata', error_description: 'Falta el código' })
    expect(toOauthErrorResponse(unreadable, 'invalid_request').status).toBe(400)
    expect(toOauthErrorResponse(new MalformedBody(), 'invalid_request').status).toBe(400)
  })

  test('a method the endpoint does not have is a 405, invalid_request whatever the fallback', async () => {
    const response = toOauthErrorResponse(new MethodNotAllowed('GET', '/oauth/register'), 'invalid_client_metadata')

    expect([response.status, (await response.json() as { error: string }).error]).toEqual([405, 'invalid_request'])
  })

  test('nobody caches an answer about tokens', () => {
    expect(toOauthErrorResponse(new CodeUsed('Used'), 'invalid_request').headers.get('cache-control')).toBe('no-store')
  })

  test('anything else, a TypeError too, is a server_error that tells nothing about the inside', async () => {
    const log = captureLines()
    try {
      const response = toOauthErrorResponse(new Error('database exploded'), 'invalid_request')

      expect([response.status, await response.json()]).toEqual([500, { error: 'server_error', error_description: 'Something went wrong' }])
      expect(toOauthErrorResponse(new TypeError('x is undefined'), 'invalid_request').status).toBe(500)
    } finally {
      log.restore()
    }
  })

  test('as a router\'s onError, its 405s and a broken form are OAuth\'s too', async () => {
    const router = new HttpRouter({ prefix: '', public: true, onError: error => toOauthErrorResponse(error, 'invalid_request') })
    router.post('/oauth/token', async request => Response.json(Object.fromEntries(await request.formData())))
    const call = (init: RequestInit) => router.answer(new Request('http://shop.test/oauth/token', init))!

    expect(await (await call({ method: 'GET' })).json()).toMatchObject({ error: 'invalid_request' })
    const broken = await call({ method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=x' }, body: 'garbage' })
    expect([broken.status, (await broken.json() as { error: string }).error]).toEqual([400, 'invalid_request'])
  })
})

