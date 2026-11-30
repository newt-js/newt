import { describe }      from 'bun:test'
import { expect }        from 'bun:test'
import { test }          from 'bun:test'
// --------------------------------------------------------
import { captureScopes } from './capture-scopes/capture-scopes'
import { defineScope }   from './define-scope'
import { runInScopes }   from './run-in-scopes/run-in-scopes'

describe('defineScope', () => {
  test('carries a value down to everything run in it, across awaits', async () => {
    const workspace = defineScope<{ id: string }>('scope-across')
    const read = async () => {
      await Bun.sleep(1)
      return workspace.get()?.id
    }

    expect(await workspace.run({ id: 'w1' }, read)).toBe('w1')
    expect(workspace.run({ id: 'w2' }, () => workspace.get())).toEqual({ id: 'w2' })
  })

  test('has nothing outside it', () => {
    const workspace = defineScope<string>('scope-outside')

    expect(workspace.get()).toBeUndefined()
  })

  test('keeps scopes apart, each with its own value', () => {
    const one = defineScope<number>('scope-one')
    const two = defineScope<number>('scope-two')

    expect(one.run(1, () => two.run(2, () => [one.get(), two.get()]))).toEqual([1, 2])
  })

  test('is one of a kind by its name', () => {
    defineScope<string>('scope-twice')

    expect(() => defineScope<string>('scope-twice')).toThrow("A scope named 'scope-twice' is defined already")
  })

  test('is captured by its name where it was entered, and entered again from what was captured', () => {
    const workspace = defineScope<string>('scope-captured')
    const user = defineScope<{ id: string }>('scope-captured-user')

    const captured = workspace.run('w1', () => user.run({ id: 'ana' }, () => captureScopes()))

    expect(captured).toMatchObject({ 'scope-captured': 'w1', 'scope-captured-user': { id: 'ana' } })
    expect(captureScopes()).not.toHaveProperty('scope-captured')
    expect(runInScopes(captured, () => [workspace.get(), user.get()])).toEqual(['w1', { id: 'ana' }])
  })

  test('leaves out, when entered again, a scope no longer defined', () => {
    expect(runInScopes({ 'scope-gone': 'w1' }, () => 'ran')).toBe('ran')
  })
})
