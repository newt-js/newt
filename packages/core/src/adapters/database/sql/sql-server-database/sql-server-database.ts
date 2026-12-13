import type { ReservedSQL }      from 'bun'
import { SQL }                   from 'bun'
import { AsyncLocalStorage }     from 'node:async_hooks'
// --------------------------------------------------------
import type { DatabaseAdapter }  from '../../../../application/data/data'
import { envNameOf }             from '../../../../application/data/data'
import { requiredEnv }           from '../../../../application/data/data'
import type { Database }         from '../../../../application/database/database'
import { ConcurrencyConflict }   from '../../../../domain/errors/errors'
import { DuplicateValue }        from '../../../../domain/errors/errors'
import type { Records }          from '../../../../domain/repository/records'
import type { StoredRow }        from '../../../../domain/repository/records'
import type { GuardOptions }     from '../../../../domain/repository/transactions/transactions'
import { MemoryDatabase }        from '../../memory/memory-database/memory-database'
import { TransactionScope }      from '../../transaction-scope/transaction-scope'
import type { TransactionSteps } from '../../transaction-scope/transaction-scope'
import type { Migrations }       from '../migrations/database-migrations/database-migrations'
import { databaseMigrations }    from '../migrations/database-migrations/database-migrations'
import { migrated }              from '../migrations/database-migrations/database-migrations'
import type { SqlRow }           from '../sql-dialect/sql-dialect'
import type { SqlServerDialect } from '../sql-dialect/sql-dialect'
import { assertCodePointText }   from '../sql-dialect/sql-dialect'
import { SqlOutbox }             from '../sql-outbox/sql-outbox'
import type { SqlExecutor }      from '../sql-records/sql-records'
import { SqlRecords }            from '../sql-records/sql-records'

export type SqlServerDatabaseOptions = {
  url: string
  migrations?: string | undefined
  connections?: number | undefined
  waitTimeoutMs?: number | undefined
}

type State = { connection?: ReservedSQL | undefined, turn: Promise<void>, rolledBack?: { cause: unknown } | undefined }

const WAIT_TIMEOUT_MS = 30_000

/** A database on a server, Postgres or MySQL, through a pool of connections: a transaction holds one of them. */
export class SqlServerDatabase extends TransactionScope<State> implements Database {

  readonly outbox: SqlOutbox
  readonly migrations: Migrations

  private readonly sql: SQL
  private readonly holding = new AsyncLocalStorage<State>()
  private readonly schema = { generation: 0 }
  private readonly byName = new Map<string, SqlRecords<StoredRow>>()
  private savepoints = 0

  protected constructor(
    private readonly dialect: SqlServerDialect,
    private readonly options: SqlServerDatabaseOptions,
    framework: string,
  ) {
    super()
    this.sql = new SQL({ url: options.url, max: options.connections ?? 10 })
    const read = (text: string, params?: unknown[]) => this.query(text, params)
    this.outbox = new SqlOutbox(dialect, fn => this.run(() => fn(read)), read)
    this.migrations = databaseMigrations({
      dialect,
      transaction: (key, fn) => this.run(async () => {
        await dialect.migrationLock(read, key)
        return fn(read)
      }),
      read,
    }, framework, options.migrations, this.schema)
  }

  /** Connects, then runs its migrations and checks its text. */
  static open<D extends SqlServerDatabase>(this: { connect(options: SqlServerDatabaseOptions): D }, options: SqlServerDatabaseOptions): Promise<D> {
    return migrated(this.connect(options))
  }

  checkText(): Promise<void> {
    return assertCodePointText(this.dialect, (text, params) => this.query(text, params))
  }

  override async guard(keys: string[], options: GuardOptions = {}): Promise<void> {
    this.assertNotEnded()
    const state = this.state
    if (!state) {
      throw new Error('A guard is taken inside a transaction')
    }
    await this.onConnection(state, connection => this.dialect.lock(connection, [...new Set(keys)].sort(), options.waitMs ?? this.options.waitTimeoutMs ?? WAIT_TIMEOUT_MS))
  }

  records<Row extends StoredRow>(name: string): Records<Row> {
    return this.byName.getOrInsertComputed(name, () => new SqlRecords<StoredRow>(name, this.executor, this.dialect, this.schema)) as unknown as Records<Row>
  }

  async query(text: string, params: unknown[] = []): Promise<SqlRow[]> {
    return [...await this.statement(text, params) as SqlRow[]]
  }

  async close(): Promise<void> {
    await this.sql.close()
  }

  protected started(): { state: State, steps: TransactionSteps } {
    const state: State = { turn: Promise.resolve() }
    return {
      state,
      steps: {
        begin: async () => {
          const connection = state.connection = await this.sql.reserve()
          try {
            for (const statement of this.dialect.begin) {
              await connection.unsafe(statement)
            }
          } catch (error) {
            await connection.unsafe('ROLLBACK').catch(() => {})
            connection.release()
            state.connection = undefined
            throw error
          }
        },
        commit: () => this.inTurn(state, async connection => {
          this.assertNotRolledBack(state)
          this.dialect.committed(await connection.unsafe('COMMIT'))
        }),
        rollback: async () => {
          if (state.connection) {
            await this.inTurn(state, connection => connection.unsafe('ROLLBACK'))
          }
        },
        end: async () => {
          const connection = state.connection
          if (!connection) {
            return
          }
          try {
            await this.dialect.release?.(connection)
          } finally {
            connection.release()
          }
        },
      },
    }
  }

  protected override told(error: unknown): unknown {
    return this.dialect.isCollision(error) ? new DuplicateValue() : this.dialect.isConflict(error) ? new TransactionConflict(error) : error
  }

  private statement(text: string, params: unknown[]): Promise<unknown> {
    this.assertNotEnded()
    const state = this.state
    return state ? this.onConnection(state, connection => connection.unsafe(text, params)) : this.sql.unsafe(text, params)
  }

  private onConnection<T>(state: State, fn: (connection: ReservedSQL) => Promise<T>): Promise<T> {
    return this.inTurn(state, async connection => {
      this.assertNotEnded()
      this.assertNotRolledBack(state)
      try {
        return await fn(connection)
      } catch (error) {
        if (this.dialect.rollsBackTransaction?.(error)) {
          state.rolledBack ??= { cause: error }
        }
        throw error
      }
    })
  }

  private assertNotRolledBack(state: State): void {
    if (state.rolledBack) {
      throw new TransactionConflict(state.rolledBack.cause)
    }
  }

  /** One statement at a time on a transaction's connection, in the order they came. */
  private async inTurn<T>(state: State, fn: (connection: ReservedSQL) => Promise<T>): Promise<T> {
    if (this.holding.getStore() === state) {
      return fn(state.connection!)
    }
    const before = state.turn
    const { promise, resolve } = Promise.withResolvers<void>()
    state.turn = promise
    try {
      await before
      return await this.holding.run(state, () => fn(state.connection!))
    } finally {
      resolve()
    }
  }

  private readonly executor: SqlExecutor = {
    all: (text, params) => this.query(text, params),
    run: async (text, params) => this.dialect.changed(await this.statement(text, params)),
    read: table => this.reading(table),
    write: async fn => {
      this.assertNotEnded()
      const state = this.state
      if (!state) {
        return this.run(fn)
      }
      if (!this.dialect.failedStatementAborts) {
        return fn()
      }
      return this.onConnection(state, async connection => {
        const savepoint = `newt_write_${++this.savepoints}`
        await connection.unsafe(`SAVEPOINT ${savepoint}`)
        try {
          const result = await fn()
          await connection.unsafe(`RELEASE SAVEPOINT ${savepoint}`)
          return result
        } catch (error) {
          await connection.unsafe(`ROLLBACK TO SAVEPOINT ${savepoint}`)
          throw error
        }
      })
    },
  }
}

export class TransactionConflict extends ConcurrencyConflict {
  readonly code = 'transaction_conflict'
  constructor(cause?: unknown) {
    super('Another change got in the way. Try again.')
    if (cause !== undefined) {
      Object.defineProperty(this, 'cause', { value: cause })
    }
  }
}

/** A context's database on the server <CONTEXT>_DATABASE_URL names; in memory for its tests. */
export function onServer(database: { open(options: SqlServerDatabaseOptions): Promise<Database> }): DatabaseAdapter {
  return {
    open: async (context, migrations, place) => {
      if (place === 'memory') return new MemoryDatabase()
      return database.open({ url: requiredEnv(`${envNameOf(context)}_DATABASE_URL`), migrations })
    },
  }
}
