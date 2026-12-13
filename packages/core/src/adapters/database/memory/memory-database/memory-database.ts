import type { DatabaseAdapter } from '../../../../application/data/data'
import type { Database }        from '../../../../application/database/database'
import type { Records }         from '../../../../domain/repository/records'
import type { StoredRow }       from '../../../../domain/repository/records'
import { MemoryOutbox }         from '../memory-outbox/memory-outbox'
import { MemoryRecords }        from '../memory-records/memory-records'
import { MemoryTransactions }   from '../memory-transactions/memory-transactions'

export class MemoryDatabase extends MemoryTransactions implements Database {

  readonly outbox = new MemoryOutbox(this)
  private readonly byName = new Map<string, MemoryRecords<StoredRow>>()

  records<Row extends StoredRow>(name: string): Records<Row> {
    return this.byName.getOrInsertComputed(name, () => new MemoryRecords<StoredRow>(name, this)) as unknown as Records<Row>
  }

  async close(): Promise<void> {}
}

/** A context's database in memory, configured or not: lost on stop. */
export function memoryDatabase(): DatabaseAdapter {
  return { open: async () => new MemoryDatabase() }
}
