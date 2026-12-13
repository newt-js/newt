import { afterEach }             from 'bun:test'
import { describe }              from 'bun:test'
import { expect }                from 'bun:test'
import { mock }                  from 'bun:test'
import { spyOn }                 from 'bun:test'
import { test }                  from 'bun:test'
// --------------------------------------------------------
import { log }                   from '../../../../application/platform/log/log'
import { Lane }                  from './transaction-scope'
import { TransactionScope }      from './transaction-scope'
import type { TransactionSteps } from './transaction-scope'

afterEach(() => {
  mock.restore()
})

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

class Scope extends TransactionScope<undefined> {
  constructor(private readonly steps: Partial<TransactionSteps>) {
    super()
  }

  protected started() {
    return { state: undefined, steps: { begin: () => {}, commit: () => {}, rollback: () => {}, ...this.steps } }
  }
}

describe('Lane', () => {
  test('runs one thing at a time, in the order they came, each told its own result', async () => {
    const lane = new Lane()
    const order: string[] = []

    const results = await Promise.all([
      lane.exclusive(async () => {
        await pause(20)
        order.push('first')
        return 1
      }, 1_000),
      lane.exclusive(() => {
        order.push('second')
        return 2
      }),
      lane.exclusive(() => Promise.reject(new Error('third failed')), 1_000).catch((error: Error) => error.message),
    ])

    expect(order).toEqual(['first', 'second'])
    expect(results).toEqual([1, 2, 'third failed'])
  })

  test('gives up on what waited too long, and skips it once its turn comes', async () => {
    const lane = new Lane()
    let ran = false
    const holding = lane.exclusive(() => pause(60), 1_000)

    await expect(lane.exclusive(() => {
      ran = true
    }, 20)).rejects.toThrow('Waited 20 ms for the database')
    await holding
    await lane.drain()

    expect(ran).toBe(false)
  })
})

describe('TransactionScope', () => {
  test('a rollback that fails is logged, not thrown, so the first error is the one that reaches the caller', async () => {
    const error = spyOn(log, 'error').mockImplementation(() => {})
    const boom = new Error('boom')
    const scope = new Scope({ rollback: () => {
      throw boom
    } })

    await expect(scope.run(() => Promise.reject(new Error('first')))).rejects.toThrow('first')
    expect(error).toHaveBeenCalledWith('[database] rolling back after an error failed too; the first error is the one thrown', { error: boom })
  })

  test('ends the transaction, whatever its outcome; an end that fails is logged, not thrown: the outcome stands', async () => {
    const error = spyOn(log, 'error').mockImplementation(() => {})
    const boom = new Error('boom')
    let ended = 0
    const scope = new Scope({ end: () => {
      ended++
      throw boom
    } })

    expect(await scope.run(() => 'value')).toBe('value')
    await expect(scope.run(() => Promise.reject(new Error('fails')))).rejects.toThrow('fails')
    expect(ended).toBe(2)
    expect(error).toHaveBeenCalledWith('[database] ending the transaction failed; its outcome stands', { error: boom })
  })

  test('a callback after a commit that throws is logged, and the ones after it still run', async () => {
    const error = spyOn(log, 'error').mockImplementation(() => {})
    const boom = new Error('boom')
    const scope = new Scope({})
    const ran: number[] = []

    await scope.run(() => {
      scope.afterCommit(() => {
        throw boom
      })
      scope.afterCommit(() => ran.push(2))
    })

    expect(ran).toEqual([2])
    expect(error).toHaveBeenCalledWith('[database] a callback after a commit failed; the transaction is committed', { error: boom })
  })
})
