import { test }                          from 'bun:test'
// --------------------------------------------------------
import { describeFlowsContract }         from '../../../../application/database/contract/describe-flows-contract/describe-flows-contract'
import { describeInboxContract }         from '../../../../application/database/contract/describe-inbox-contract/describe-inbox-contract'
import { describeOutboxContract }        from '../../../../application/database/contract/describe-outbox-contract/describe-outbox-contract'
import type { ContractRow }              from '../../../../domain/repository/contract/describe-records-contract/describe-records-contract'
import { describeRecordsContract }       from '../../../../domain/repository/contract/describe-records-contract/describe-records-contract'
import { describeSqlDatabaseContract }   from '../contract/describe-sql-database-contract/describe-sql-database-contract'
import type { SqlServerDatabase }        from '../sql-server-database/sql-server-database'
import type { SqlServerDatabaseOptions } from '../sql-server-database/sql-server-database'
import type { FreshDatabase }            from './fresh-database'
import { freshDatabase }                 from './fresh-database'

/** Every contract a database on a server keeps, each test on a database of its own; skipped with no server. */
export function describeServerDatabase(
  name: string,
  Database: { open(options: SqlServerDatabaseOptions): Promise<SqlServerDatabase> },
  server: { kind: 'postgres' | 'mysql', url: string | undefined, variable: string },
  migrations: string,
): void {
  const url = server.url
  if (!url) {
    test.skip(`${name} runs against a server: set ${server.variable}`, () => {})
    return
  }
  const opened = new Map<SqlServerDatabase, FreshDatabase>()
  const open = async (folder = migrations) => {
    const fresh = await freshDatabase(server.kind, url)
    const database = await Database.open({ url: fresh.url, migrations: folder })
    opened.set(database, fresh)
    return database
  }
  const close = async (database: unknown) => {
    await (database as SqlServerDatabase).close()
    await opened.get(database as SqlServerDatabase)?.drop()
    opened.delete(database as SqlServerDatabase)
  }

  describeRecordsContract(name, {
    open: async () => {
      const database = await open()
      return { transactions: database, records: database.records<ContractRow>('things') }
    },
    close: world => close(world.transactions),
  })
  describeOutboxContract(name, { open: () => open(), close })
  describeInboxContract(name, { open: () => open(), close })
  describeFlowsContract(name, { open: () => open(), close })
  describeSqlDatabaseContract(name, {
    concurrent: true,
    open: async (folder = migrations) => {
      const database = await open(folder)
      const at = opened.get(database)!.url
      return { database, twin: () => Database.open({ url: at, migrations: folder }) }
    },
    close: world => close(world.database),
  })
}
