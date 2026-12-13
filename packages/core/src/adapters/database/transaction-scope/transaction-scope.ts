import { AsyncLocalStorage }   from 'node:async_hooks'
// --------------------------------------------------------
import { log }                 from '../../../application/platform/log/log'
import type { GuardOptions }   from '../../../domain/repository/transactions/transactions'
import type { SaveInProgress } from '../../../domain/repository/transactions/transactions'
import { TransactionSpoiled }  from '../../../domain/repository/transactions/transactions'

/** How a database begins, commits, rolls back and ends one transaction. */
export type TransactionSteps = {
  begin(): void | Promise<void>
  commit(): void | Promise<void>
  rollback(): void | Promise<void>
  end?(): void | Promise<void>
}

type Transaction<State> = {
  open: boolean
  state: State
  saves: Set<string>
  committed: (() => void)[]
  rolledBack: (() => void)[]
  spoiled?: { cause: unknown } | undefined
}

const ENDED = 'This call belongs to a transaction that has ended: it came after the transaction committed or rolled back (a call left unawaited, or a branch of a Promise.all still running when another threw). Await every call inside a transaction.'

/** One thing at a time, in the order they came; with a wait, it gives up on what waited longer, and skips it once its turn comes. */
export class Lane {

  private queue: Promise<void> = Promise.resolve()

  exclusive<T>(fn: () => T | Promise<T>, waitTimeoutMs?: number): Promise<T> {
    let timedOut = false
    const { promise, resolve, reject } = Promise.withResolvers<T>()
    const timer = waitTimeoutMs === undefined ? undefined : setTimeout(() => {
      timedOut = true
      reject(new Error(`Waited ${waitTimeoutMs} ms for the database: a transaction holds it. If this runs inside that transaction, from code that lost it (AsyncLocalStorage.snapshot, an EventEmitter), it waits for itself.`))
    }, waitTimeoutMs)
    this.queue = this.queue.then(async () => {
      clearTimeout(timer)
      if (timedOut) {
        return
      }
      try {
        resolve(await fn())
      } catch (error) {
        reject(error)
      }
    })
    return promise
  }

  async drain(): Promise<void> {
    await this.queue
  }
}

/**
 * The transactions of a database: which one a call belongs to, what runs once it commits or rolls back, and a save that
 * is all or none. Each database says, in started(), how it begins and ends one; with a lane, they run one at a time.
 */
export abstract class TransactionScope<State> {

  private readonly current = new AsyncLocalStorage<Transaction<State>>()
  private readonly saving = new AsyncLocalStorage<SaveInProgress>()

  protected constructor(private readonly serial?: { lane: Lane, waitTimeoutMs?: number | undefined }) {}

  protected abstract started(): { state: State, steps: TransactionSteps }

  get inTransaction(): boolean {
    return this.current.getStore()?.open === true
  }

  run<T>(fn: () => T | Promise<T>): Promise<T> {
    return this.enter(() => fn(), false).catch((error: unknown) => {
      throw this.told(error)
    })
  }

  save<T>(fn: (save: SaveInProgress) => Promise<T>): Promise<T> {
    return this.enter(transaction => {
      const save: SaveInProgress = { modules: transaction.saves, read: new Set() }
      return this.saving.run(save, () => fn(save))
    }, true).catch((error: unknown) => {
      throw this.told(error)
    })
  }

  /** On a lane, a transaction holds the database alone already: a guard only checks that it is taken inside one. */
  async guard(_keys: string[], _options?: GuardOptions): Promise<void> {
    this.assertNotEnded()
    if (!this.inTransaction) {
      throw new Error('A guard is taken inside a transaction')
    }
  }

  afterCommit(fn: () => void): void {
    this.assertNotEnded()
    const transaction = this.current.getStore()
    if (transaction?.open) {
      transaction.committed.push(fn)
    } else {
      fn()
    }
  }

  afterRollback(fn: () => void): void {
    const transaction = this.current.getStore()
    if (transaction?.open) {
      transaction.rolledBack.push(fn)
    }
  }

  /** Refuses a call that comes after its transaction ended, instead of running it outside. */
  assertNotEnded(): void {
    if (this.current.getStore()?.open === false) {
      throw new Error(ENDED)
    }
  }

  /** Tells the save in progress that it read these records. */
  reading(records: string): void {
    this.saving.getStore()?.read.add(records)
  }

  /** An error that leaves run or save, as newt says it: a database tells its own collisions and conflicts. */
  protected told(error: unknown): unknown {
    return error
  }

  /** The state of the transaction in progress; none outside one. */
  protected get state(): State | undefined {
    const transaction = this.current.getStore()
    return transaction?.open ? transaction.state : undefined
  }

  protected exclusive<T>(fn: () => T | Promise<T>): Promise<T> {
    return this.serial ? this.serial.lane.exclusive(fn, this.serial.waitTimeoutMs) : (async () => fn())()
  }

  protected async drain(): Promise<void> {
    await this.serial?.lane.drain()
  }

  private async enter<T>(fn: (transaction: Transaction<State>) => T | Promise<T>, allOrNone: boolean): Promise<T> {
    const joined = this.current.getStore()
    if (joined?.open) {
      if (!allOrNone) {
        return fn(joined)
      }
      try {
        return await fn(joined)
      } catch (error) {
        joined.spoiled ??= { cause: error }
        throw error
      }
    }
    this.assertNotEnded()
    const body = async () => {
      const { state, steps } = this.started()
      const transaction: Transaction<State> = { open: true, state, saves: new Set(), committed: [], rolledBack: [] }
      let committed = false
      try {
        const value = await this.inside(transaction, steps, fn)
        committed = true
        return { value, transaction }
      } catch (error) {
        if (!committed) {
          runEach(transaction.rolledBack.reverse(), 'a callback after a rollback failed; the transaction is rolled back')
        }
        throw error
      }
    }
    const { value, transaction } = this.serial ? await this.exclusive(body) : await body()
    runEach(transaction.committed, 'a callback after a commit failed; the transaction is committed')
    return value
  }

  private async inside<T>(transaction: Transaction<State>, steps: TransactionSteps, fn: (transaction: Transaction<State>) => T | Promise<T>): Promise<T> {
    // A rollback that fails is logged, not thrown, so the first error is the one that reaches the caller.
    const rollBack = async () => {
      try {
        await steps.rollback()
      } catch (error) {
        log.error('[database] rolling back after an error failed too; the first error is the one thrown', { error })
      }
    }
    await steps.begin()
    try {
      let value: T
      try {
        value = await this.current.run(transaction, () => fn(transaction))
      } catch (error) {
        transaction.open = false
        await rollBack()
        throw error
      }
      transaction.open = false
      if (transaction.spoiled) {
        await rollBack()
        throw new TransactionSpoiled(transaction.spoiled.cause)
      }
      try {
        await steps.commit()
      } catch (error) {
        await rollBack()
        throw error
      }
      return value
    } finally {
      try {
        await steps.end?.()
      } catch (error) {
        log.error('[database] ending the transaction failed; its outcome stands', { error })
      }
    }
  }
}

/** Runs every callback, in order: one that throws is logged, and the ones after it still run. */
function runEach(callbacks: (() => void)[], failure: string): void {
  for (const each of callbacks) {
    try {
      each()
    } catch (error) {
      log.error(`[database] ${failure}`, { error })
    }
  }
}
