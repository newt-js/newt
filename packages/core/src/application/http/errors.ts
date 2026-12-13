import { ZodError }          from 'zod'
// --------------------------------------------------------
import { ForbiddenError }    from '../../domain/errors/forbidden-error/forbidden-error'
import { KnownError }        from '../../domain/errors/known-error/known-error'
import { NotFoundError }     from '../../domain/errors/not-found-error/not-found-error'
import { TooManyRequests }   from '../../domain/errors/too-many-requests/too-many-requests'
import { UnauthorizedError } from '../../domain/errors/unauthorized-error/unauthorized-error'
import { ValidationError }   from '../../domain/errors/validation-error/validation-error'
import { log }               from '../platform/log/log'

export class MalformedBody extends ValidationError {
  readonly code = 'malformed_body'
  constructor(cause?: unknown) {
    super('The body cannot be read as what was asked for')
    this.cause = cause
  }
}

export class UnsupportedMediaType extends KnownError {
  readonly kind = 'unsupported_media_type'
  readonly code = 'unsupported_media_type'
  constructor() {
    super('The body is read as JSON: send it with content-type application/json')
  }
}

export class PayloadTooLarge extends KnownError<{ maxBytes: number }> {
  readonly kind = 'too_large'
  readonly code = 'payload_too_large'
  constructor(maxBytes: number) {
    super(`The body is longer than the ${maxBytes} bytes it may be`, { maxBytes })
  }
}

export class MethodNotAllowed extends KnownError<{ method: string, path: string }> {
  readonly kind = 'method_not_allowed'
  readonly code = 'method_not_allowed'
  constructor(method: string, path: string) {
    super(`${path} does not take ${method}`, { method, path })
  }
}

export class RouteNotFound extends NotFoundError<{ method: string, path: string }> {
  readonly code = 'route_not_found'
  constructor(method: string, path: string) {
    super(`No route ${method} ${path}`, { method, path })
  }
}

export class NotSignedIn extends UnauthorizedError {
  readonly code = 'not_signed_in'
  constructor() {
    super('Sign in first')
  }
}

export class CrossOriginRefused extends ForbiddenError {
  readonly code = 'cross_origin_refused'
  constructor() {
    super('A page of another origin may not send this')
  }
}

const STATUSES: Record<string, number> = {
  validation: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  method_not_allowed: 405,
  conflict: 409,
  too_large: 413,
  unsupported_media_type: 415,
  unprocessable: 422,
  too_many_requests: 429,
}

/** The status of a kind of known error, or null for a kind HTTP does not know. */
export function statusOf(kind: string): number | null {
  return STATUSES[kind] ?? null
}

/** The body of an error's answer. */
export type ErrorBody = {
  error: string
  code: string
  params?: Record<string, unknown>
  issues?: unknown[]
}

/** Tells one who ran into a rate limit when to try again. */
function retryAfter(error: unknown): Record<string, string> {
  return error instanceof TooManyRequests ? { 'retry-after': String(error.params.retryAfterSeconds) } : {}
}

/**
 * An error as an answer: a known error with the status of its kind, its message, code and params; invalid input a 400
 * with its issues; anything else a 500 that tells nothing of the inside, and is logged.
 */
export function toErrorResponse(error: unknown): Response {
  const answer = (status: number, body: ErrorBody) => Response.json(body, { status, headers: retryAfter(error) })
  const status = error instanceof KnownError ? statusOf(error.kind) : null
  if (error instanceof KnownError && status !== null) {
    const params = Object.keys(error.params).length > 0 ? { params: error.params } : {}
    return answer(status, { error: error.message, code: error.code, ...params })
  }
  if (error instanceof ZodError) {
    return answer(400, { error: 'The input is not valid', code: 'validation', issues: error.issues })
  }
  log.error('[http] unexpected error', { error })
  return answer(500, { error: 'Something went wrong', code: 'internal' })
}

/** An error as OAuth answers it: the code `codes` maps its own to, or `fallback`, never cached. */
export function toOauthErrorResponse(error: unknown, fallback: string, codes: Record<string, string> = {}): Response {
  const answer = (status: number, code: string, description: string) =>
    Response.json({ error: code, error_description: description }, { status, headers: { 'cache-control': 'no-store', ...retryAfter(error) } })

  if (error instanceof SyntaxError || error instanceof MalformedBody) {
    return answer(400, fallback, 'The input is not valid')
  }
  if (error instanceof MethodNotAllowed) {
    return answer(405, codes[error.code] ?? 'invalid_request', error.message)
  }
  const status = error instanceof KnownError ? statusOf(error.kind) : null
  if (error instanceof KnownError && status !== null) {
    return answer(status, codes[error.code] ?? fallback, error.message)
  }
  if (error instanceof ZodError) {
    return answer(400, fallback, error.issues[0]?.message ?? 'The input is not valid')
  }
  log.error('[oauth] unexpected error', { error })
  return answer(500, 'server_error', 'Something went wrong')
}
