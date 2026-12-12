import type { EventPublisher } from '../events/bus/event-publisher'
import { UseCaseRunner }       from '../use-case/use-case-runner/use-case-runner'
import type { Records }        from './records/records'
import type { StoredRow }      from './records/stored-row'
import type { Transactions }   from './transactions/transactions'

export type RepositoryDeps = {
  /** Where a repository reads its table: the context's database. */
  readonly database: { records<Row extends StoredRow>(table: string): Records<Row> }
  readonly transactions: Transactions
  readonly bus: EventPublisher
  readonly useCaseRunner?: UseCaseRunner | undefined
}
