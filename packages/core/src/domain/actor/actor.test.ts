import { describe }          from 'bun:test'
import { expect }            from 'bun:test'
import { test }              from 'bun:test'
// --------------------------------------------------------
import { UnauthorizedError } from '../errors/errors'
import { NoActor }           from './actor'
import { actorScope }        from './actor'
import { currentActor }      from './actor'
import { findCurrentActor }  from './actor'
import { runAsActor }        from './actor'

describe('NoActor', () => {
  test('is an unauthorized error that asks to sign in', () => {
    const error = new NoActor()

    expect(error).toBeInstanceOf(UnauthorizedError)
    expect(error.code).toBe('not_signed_in')
    expect(error.message).toBe('Sign in to continue')
  })
})

describe('currentActor', () => {
  test('is whoever the work runs as', () => {
    expect(runAsActor({ userId: 'user-1' }, () => currentActor())).toEqual({ userId: 'user-1' })
  })

  test('throws outside a request: nobody is signed in', () => {
    expect(() => currentActor()).toThrow(NoActor)
  })
})

describe('findCurrentActor', () => {
  test('is whoever the work runs as, and nobody outside a request', () => {
    expect(runAsActor({ userId: 'user-1' }, () => findCurrentActor())).toEqual({ userId: 'user-1' })
    expect(findCurrentActor()).toBeUndefined()
  })
})

describe('runAsActor', () => {
  test('runs the work as the actor, even after awaiting', async () => {
    const seen = await runAsActor({ userId: 'user-1' }, async () => {
      await Bun.sleep(0)
      return actorScope.get()
    })

    expect(seen).toEqual({ userId: 'user-1' })
  })
})
