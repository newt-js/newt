export type GuardOptions = {
  waitMs?: number | undefined
}

export type SaveInProgress = {
  readonly modules: Set<string>
  readonly read: Set<string>
}

export interface Transactions {
  run<T>(fn: () => T | Promise<T>): Promise<T>
  save<T>(fn: (save: SaveInProgress) => Promise<T>): Promise<T>
  guard(keys: string[], options?: GuardOptions): Promise<void>
  afterRollback(fn: () => void): void
}

export class GuardTimeout extends Error {
  constructor(readonly keys: string[], readonly waitMs: number) {
    super(`Waited ${waitMs} ms for ${keys.join(', ')}, held by another transaction, and gave up`)
    this.name = 'GuardTimeout'
  }
}

export class TransactionSpoiled extends Error {
  constructor(cause: unknown) {
    super('The transaction is rolled back: a save that joined it failed, and what it wrote may be half done, even though its error was caught.', { cause })
    this.name = 'TransactionSpoiled'
  }
}
