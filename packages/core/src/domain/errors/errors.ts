export type ErrorParams = Record<string, unknown>

export abstract class KnownError<P extends ErrorParams = {}> extends Error {
  abstract readonly kind: string
  abstract readonly code: string
  readonly params: P

  constructor(message: string, params: P = {} as P) {
    super(message)
    this.name = new.target.name
    this.params = params
  }
}

export abstract class ValidationError<P extends ErrorParams = {}> extends KnownError<P> {
  readonly kind = 'validation'
}

export abstract class NotFoundError<P extends ErrorParams = {}> extends KnownError<P> {
  readonly kind = 'not_found'
}

export abstract class ConflictError<P extends ErrorParams = {}> extends KnownError<P> {
  readonly kind = 'conflict'
}

export abstract class ForbiddenError<P extends ErrorParams = {}> extends KnownError<P> {
  readonly kind = 'forbidden'
}

export abstract class UnauthorizedError<P extends ErrorParams = {}> extends KnownError<P> {
  readonly kind = 'unauthorized'
}

export abstract class ConcurrencyConflict<P extends ErrorParams = {}> extends ConflictError<P> {}

export class DuplicateValue extends ConcurrencyConflict<{ fields: string[] }> {
  readonly code = 'duplicate_value'
  constructor(fields: string[] = []) {
    super(fields.length ? `There is already one with this ${fields.join(' and ')}` : 'There is already one like it', { fields })
  }
}

export class StaleVersion extends ConcurrencyConflict {
  readonly code = 'stale_version'
  constructor() {
    super('Someone changed it in the meantime. Try again.')
  }
}

export class ReferenceNotFound extends ValidationError<{ resource: string, id: string }> {
  readonly code = 'reference_not_found'
  constructor(resource: string, id: string) {
    super(`The ${resource} ${id} does not exist`, { resource, id })
  }
}

export class TooManyRequests extends KnownError<{ limit: string, retryAfterSeconds: number }> {
  readonly kind = 'too_many_requests'
  readonly code = 'too_many_requests'
  constructor(limit: string, retryAfterMs: number) {
    const retryAfterSeconds = Math.ceil(retryAfterMs / 1000)
    super(`Too many requests: try again in ${retryAfterSeconds} s`, { limit, retryAfterSeconds })
  }
}
