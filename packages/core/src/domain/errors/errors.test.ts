import { describe }            from 'bun:test'
import { expect }              from 'bun:test'
import { test }                from 'bun:test'
// --------------------------------------------------------
import { ConcurrencyConflict } from './errors'
import { ConflictError }       from './errors'
import { DuplicateValue }      from './errors'
import { ForbiddenError }      from './errors'
import { KnownError }          from './errors'
import { NotFoundError }       from './errors'
import { ReferenceNotFound }   from './errors'
import { StaleVersion }        from './errors'
import { TooManyRequests }     from './errors'
import { UnauthorizedError }   from './errors'
import { ValidationError }     from './errors'

class SomeValidation extends ValidationError {
  readonly code = 'example'
}

class SomeNotFound extends NotFoundError {
  readonly code = 'example'
}

class SomeConflict extends ConflictError {
  readonly code = 'example'
}

class SomeForbidden extends ForbiddenError {
  readonly code = 'example'
}

class SomeUnauthorized extends UnauthorizedError {
  readonly code = 'example'
}

class SomeConcurrencyConflict extends ConcurrencyConflict {
  readonly code = 'example'
}

class ThingNotFound extends KnownError {
  readonly kind = 'not_found'
  readonly code = 'thing.not_found'
}

describe('KnownError', () => {
  test('is an Error named after the concrete class, keeping its message, kind, code and params', () => {
    const error = new ThingNotFound('Thing 1 not found')

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('ThingNotFound')
    expect(error.message).toBe('Thing 1 not found')
    expect(error.kind).toBe('not_found')
    expect(error.params).toEqual({})
    expect(error.code).toBe('thing.not_found')
  })
})

describe('ValidationError', () => {
  test('is a known error, told apart by its class', () => {
    const error = new SomeValidation('x')

    expect(error).toBeInstanceOf(KnownError)
    expect(error).toBeInstanceOf(ValidationError)
  })

  test('is not taken for another category', () => {
    // @ts-expect-error a NotFoundError is no ValidationError
    const error: ValidationError = new SomeNotFound('x')

    expect(error).not.toBeInstanceOf(ValidationError)
  })
})

describe('NotFoundError', () => {
  test('is a known error, told apart by its class', () => {
    const error = new SomeNotFound('x')

    expect(error).toBeInstanceOf(KnownError)
    expect(error).toBeInstanceOf(NotFoundError)
  })

  test('is not taken for another category', () => {
    // @ts-expect-error a ValidationError is no NotFoundError
    const error: NotFoundError = new SomeValidation('x')

    expect(error).not.toBeInstanceOf(NotFoundError)
  })
})

describe('ConflictError', () => {
  test('is a known error, told apart by its class', () => {
    const error = new SomeConflict('x')

    expect(error).toBeInstanceOf(KnownError)
    expect(error).toBeInstanceOf(ConflictError)
  })

  test('is not taken for another category', () => {
    // @ts-expect-error a ValidationError is no ConflictError
    const error: ConflictError = new SomeValidation('x')

    expect(error).not.toBeInstanceOf(ConflictError)
  })
})

describe('ForbiddenError', () => {
  test('is a known error, told apart by its class', () => {
    const error = new SomeForbidden('x')

    expect(error).toBeInstanceOf(KnownError)
    expect(error).toBeInstanceOf(ForbiddenError)
  })

  test('is not taken for another category', () => {
    // @ts-expect-error a UnauthorizedError is no ForbiddenError
    const error: ForbiddenError = new SomeUnauthorized('x')

    expect(error).not.toBeInstanceOf(ForbiddenError)
  })
})

describe('UnauthorizedError', () => {
  test('is a known error, told apart by its class', () => {
    const error = new SomeUnauthorized('x')

    expect(error).toBeInstanceOf(KnownError)
    expect(error).toBeInstanceOf(UnauthorizedError)
  })

  test('is not taken for another category', () => {
    // @ts-expect-error a ForbiddenError is no UnauthorizedError
    const error: UnauthorizedError = new SomeForbidden('x')

    expect(error).not.toBeInstanceOf(UnauthorizedError)
  })
})

describe('ConcurrencyConflict', () => {
  test('is a conflict', () => {
    const error = new SomeConcurrencyConflict('x')

    expect(error).toBeInstanceOf(ConflictError)
    expect(error.kind).toBe('conflict')
  })
})

describe('DuplicateValue', () => {
  test('is a concurrency conflict that names the fields when it can', () => {
    const error = new DuplicateValue(['boardId', 'number'])

    expect(error).toBeInstanceOf(ConcurrencyConflict)
    expect([error.code, error.name]).toEqual(['duplicate_value', 'DuplicateValue'])
    expect(error.params).toEqual({ fields: ['boardId', 'number'] })
    expect(error.message).toBe('There is already one with this boardId and number')
  })

  test('says so without fields when the store cannot tell them', () => {
    const error = new DuplicateValue()

    expect([error.params, error.message]).toEqual([{ fields: [] }, 'There is already one like it'])
  })
})

describe('StaleVersion', () => {
  test('is a concurrency conflict: a save that lost the race to another one', () => {
    const error = new StaleVersion()

    expect(error).toBeInstanceOf(ConcurrencyConflict)
    expect(error.code).toBe('stale_version')
    expect(error.message).toBe('Someone changed it in the meantime. Try again.')
  })
})

describe('ReferenceNotFound', () => {
  test('is a validation error that names what points nowhere', () => {
    const error = new ReferenceNotFound('city', 'c1')

    expect(error).toBeInstanceOf(ValidationError)
    expect(error.code).toBe('reference_not_found')
    expect(error.params).toEqual({ resource: 'city', id: 'c1' })
    expect(error.message).toBe('The city c1 does not exist')
  })
})

describe('TooManyRequests', () => {
  test('says how long to wait, in whole seconds', () => {
    const error = new TooManyRequests('sign-in', 1500)

    expect([error.kind, error.code]).toEqual(['too_many_requests', 'too_many_requests'])
    expect(error.params).toEqual({ limit: 'sign-in', retryAfterSeconds: 2 })
    expect(error.message).toBe('Too many requests: try again in 2 s')
  })
})
