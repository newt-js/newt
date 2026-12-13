import type { EventPublisher } from '../events/event-bus'
import { UseCaseRunner }       from '../use-case/use-case-runner/use-case-runner'
import type { Records }        from './records'
import type { StoredRow }      from './records'
import type { Transactions }   from './transactions/transactions'

export type RepositoryDeps = {
  /** Where a repository reads its table: the context's database. */
  readonly database: { records<Row extends StoredRow>(table: string): Records<Row> }
  readonly transactions: Transactions
  readonly bus: EventPublisher
  readonly useCaseRunner?: UseCaseRunner | undefined
}
