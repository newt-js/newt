import type { GuardOptions }     from '../../../../domain/repository/transactions/transactions'
import type { Transactions }     from '../../../../domain/repository/transactions/transactions'
import { Lane }                  from '../../transaction-scope/transaction-scope'
import { TransactionScope }      from '../../transaction-scope/transaction-scope'
import type { TransactionSteps } from '../../transaction-scope/transaction-scope'

/** What a transaction changed of each map of rows, by id (undefined, deleted): kept apart until it commits. */
type Staged = Map<Map<string, unknown>, Map<string, unknown>>

/** Transactions in memory, one at a time: what one changes is seen inside it only, until it commits. */
export class MemoryTransactions extends TransactionScope<Staged> implements Transactions {

  constructor() {
    super({ lane: new Lane() })
  }

  async guard(_keys: string[], _options?: GuardOptions): Promise<void> {
    this.assertNotEnded()
    if (!this.inTransaction) {
      throw new Error('A guard is taken inside a transaction')
    }
  }

  /** The changes the transaction in progress makes to these rows; none outside one. */
  changes<V>(rows: Map<string, V>): Map<string, V | undefined> | undefined {
    const staged = this.state
    if (!staged) {
      return undefined
    }
    let changes = staged.get(rows)
    if (!changes) {
      changes = new Map()
      staged.set(rows, changes)
    }
    return changes as Map<string, V | undefined>
  }

  /** These rows as the transaction in progress sees them. */
  view<V>(rows: Map<string, V>): Map<string, V> {
    const changes = this.changes(rows)
    if (!changes?.size) {
      return rows
    }
    const seen = new Map(rows)
    for (const [id, row] of changes) {
      if (row === undefined) {
        seen.delete(id)
      } else {
        seen.set(id, row)
      }
    }
    return seen
  }

  protected started(): { state: Staged, steps: TransactionSteps } {
    const staged: Staged = new Map()
    const commit = () => {
      for (const [rows, changes] of staged) {
        for (const [id, row] of changes) {
          if (row === undefined) {
            rows.delete(id)
          } else {
            rows.set(id, row)
          }
        }
      }
    }
    return { state: staged, steps: { begin: () => {}, commit, rollback: () => {} } }
  }
}
