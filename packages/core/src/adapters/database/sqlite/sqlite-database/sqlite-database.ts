import { Database as SqliteConnection } from 'bun:sqlite'
import type { SQLQueryBindings }        from 'bun:sqlite'
import { realpathSync }                 from 'node:fs'
import { mkdir }                        from 'node:fs/promises'
import { rm }                           from 'node:fs/promises'
import { tmpdir }                       from 'node:os'
import { dirname }                      from 'node:path'
import { join }                         from 'node:path'
// --------------------------------------------------------
import type { DatabaseAdapter }         from '../../../../application/data/data'
import { envNameOf }                    from '../../../../application/data/data'
import type { Database }                from '../../../../application/database/database'
import { DuplicateValue }               from '../../../../domain/errors/errors'
import type { Records }                 from '../../../../domain/repository/records'
import type { StoredRow }               from '../../../../domain/repository/records'
import type { GuardOptions }            from '../../../../domain/repository/transactions/transactions'
import type { SaveInProgress }          from '../../../../domain/repository/transactions/transactions'
import type { Migrations }              from '../../sql/migrations/database-migrations/database-migrations'
import { databaseMigrations }           from '../../sql/migrations/database-migrations/database-migrations'
import { migrated }                     from '../../sql/migrations/database-migrations/database-migrations'
import { splitStatements }              from '../../sql/migrations/split-statements/split-statements'
import { MIGRATION_TABLES }             from '../../sql/sql-dialect/sql-dialect'
import type { SqlDialect }              from '../../sql/sql-dialect/sql-dialect'
import type { SqlRow }                  from '../../sql/sql-dialect/sql-dialect'
import type { SqlRun }                  from '../../sql/sql-dialect/sql-dialect'
import { assertCodePointText }          from '../../sql/sql-dialect/sql-dialect'
import { quoted }                       from '../../sql/sql-dialect/sql-dialect'
import { JOB_COLUMNS }                  from '../../sql/sql-outbox/sql-outbox'
import { SqlOutbox }                    from '../../sql/sql-outbox/sql-outbox'
import { byRunAfter }                   from '../../sql/sql-outbox/sql-outbox'
import type { SqlExecutor }             from '../../sql/sql-records/sql-records'
import { SqlRecords }                   from '../../sql/sql-records/sql-records'
import { Lane }                         from '../../transaction-scope/transaction-scope'
import { TransactionScope }             from '../../transaction-scope/transaction-scope'
import type { TransactionSteps }        from '../../transaction-scope/transaction-scope'
import { declaredCollations }           from '../declared-collations/declared-collations'

export type SqliteDatabaseOptions = {
  path: string
  migrations?: string | undefined
  waitTimeoutMs?: number | undefined
}

const FRAMEWORK = join(import.meta.dir, '..', 'migrations')
const WAIT_TIMEOUT_MS = 30_000
const BUSY_TIMEOUT_MS = 5_000
const ROLLED_BACK = 'SQLite rolled the transaction back on its own, after an error inside it: nothing in it is stored'
const ODD_COLLATIONS = new Set(['NOCASE', 'RTRIM'])

/** The lane of each file, by its real path, and how many databases are open on it: they write one at a time. */
const lanes = new Map<string, { lane: Lane, users: number }>()

/** A database in a SQLite file, with a connection that writes, one transaction at a time, and another that reads. */
export class SqliteDatabase extends TransactionScope<undefined> implements Database {

  readonly outbox: SqlOutbox
  readonly migrations: Migrations

  private readonly schema = { generation: 0 }
  private readonly byName = new Map<string, SqlRecords<StoredRow>>()
  private closed = false

  private constructor(
    private readonly writer: SqliteConnection,
    private readonly reader: SqliteConnection,
    private readonly file: string,
    private readonly temporary: string | null,
    options: SqliteDatabaseOptions,
  ) {
    const shared = lanes.get(file) ?? { lane: new Lane(), users: 0 }
    shared.users++
    lanes.set(file, shared)
    super({ lane: shared.lane, waitTimeoutMs: options.waitTimeoutMs ?? WAIT_TIMEOUT_MS })
    const all = (sql: string, params?: unknown[]) => this.executor.all(sql, params ?? [])
    this.outbox = new SqlOutbox(sqliteDialect, fn => this.run(() => fn(all)), all)
    this.migrations = databaseMigrations({
      dialect: sqliteDialect,
      // Each statement prepared alone, and let go of: a migration changes the tables the ones kept would read.
      transaction: (_, fn) => this.run(() => fn(async (sql, params = []) => {
        const statement = this.writer.prepare(sql)
        try {
          return exactIntegers(statement.all(...params as SQLQueryBindings[]) as SqlRow[])
        } finally {
          statement.finalize()
        }
      })),
      read: this.read,
    }, FRAMEWORK, options.migrations, this.schema)
  }

  /** Connects, then runs its migrations and checks its text. */
  static async open(options: SqliteDatabaseOptions): Promise<SqliteDatabase> {
    return migrated(await SqliteDatabase.connect(options))
  }

  /** Connects to its file, made if it is not there: for ':memory:', a temporary one, deleted on close. */
  static async connect(options: SqliteDatabaseOptions): Promise<SqliteDatabase> {
    const temporary = options.path === ':memory:' ? join(tmpdir(), `newt-sqlite-${crypto.randomUUID()}.db`) : null
    const path = temporary ?? options.path
    await mkdir(dirname(path), { recursive: true })
    const writer = connection(path, false)
    return new SqliteDatabase(writer, connection(path, true), realPathOf(path), temporary, options)
  }

  checkText(): Promise<void> {
    return assertCodePointText(sqliteDialect, this.read)
  }

  override run<T>(fn: () => T | Promise<T>): Promise<T> {
    return this.told(() => super.run(fn))
  }

  override save<T>(fn: (save: SaveInProgress) => Promise<T>): Promise<T> {
    return this.told(() => super.save(fn))
  }

  async guard(_keys: string[], _options?: GuardOptions): Promise<void> {
    this.assertNotEnded()
    if (!this.inTransaction) {
      throw new Error('A guard is taken inside a transaction')
    }
  }

  records<Row extends StoredRow>(name: string): Records<Row> {
    let records = this.byName.get(name)
    if (!records) {
      records = new SqlRecords<StoredRow>(name, this.executor, sqliteDialect, this.schema)
      this.byName.set(name, records)
    }
    return records as unknown as Records<Row>
  }

  async query(sql: string, params: unknown[] = []): Promise<SqlRow[]> {
    return this.inTransaction ? this.executor.all(sql, params) : this.run(() => this.executor.all(sql, params))
  }

  async close(): Promise<void> {
    if (this.closed) {
      return
    }
    this.closed = true
    await this.drain()
    this.reader.close()
    this.writer.close()
    const shared = lanes.get(this.file)
    if (shared && --shared.users === 0) {
      lanes.delete(this.file)
    }
    if (this.temporary) {
      await Promise.all(['', '-wal', '-shm'].map(suffix => rm(`${this.temporary}${suffix}`, { force: true })))
    }
  }

  protected started(): { state: undefined, steps: TransactionSteps } {
    return {
      state: undefined,
      steps: {
        begin: () => {
          this.writer.run('BEGIN IMMEDIATE')
        },
        commit: () => {
          if (!this.writer.inTransaction) {
            throw new Error(ROLLED_BACK)
          }
          this.writer.run('COMMIT')
        },
        rollback: () => {
          if (this.writer.inTransaction) {
            this.writer.run('ROLLBACK')
          }
        },
      },
    }
  }

  private async told<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn()
    } catch (error) {
      throw sqliteDialect.isCollision(error) ? new DuplicateValue() : error
    }
  }

  private on(): SqliteConnection {
    this.assertNotEnded()
    if (!this.inTransaction) {
      return this.reader
    }
    if (!this.writer.inTransaction) {
      throw new Error(ROLLED_BACK)
    }
    return this.writer
  }

  /** Reads outside a transaction, on the connection that reads. */
  private readonly read: SqlRun = async (sql, params = []) => exactIntegers(this.reader.query(sql).all(...params as SQLQueryBindings[]) as SqlRow[])

  private readonly executor: SqlExecutor = {
    all: async (sql, params) => exactIntegers(this.on().query(sql).all(...params as SQLQueryBindings[]) as SqlRow[]),
    run: async (sql, params) => {
      if (!this.inTransaction) {
        throw new Error('A write runs inside a transaction')
      }
      return Number(this.on().query(sql).run(...params as SQLQueryBindings[]).changes)
    },
    read: table => this.reading(table),
    write: fn => (this.inTransaction ? fn() : this.run(fn)),
  }
}

/** A connection to the file: one that writes, in WAL mode with foreign keys on, or one that reads only. Both give integers exact. */
function connection(path: string, readonly: boolean): SqliteConnection {
  const db = new SqliteConnection(path, readonly ? { readonly: true, safeIntegers: true } : { create: true, readwrite: true, safeIntegers: true })
  db.run(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`)
  if (!readonly) {
    whenNotBusy(() => db.run('PRAGMA journal_mode = WAL'))
    whenNotBusy(() => db.query('PRAGMA schema_version').get())
    db.run('PRAGMA synchronous = NORMAL')
    db.run('PRAGMA foreign_keys = ON')
  }
  return db
}

/** Tries again while another connection holds the file, for as long as the busy timeout. */
function whenNotBusy(fn: () => void): void {
  const deadline = Date.now() + BUSY_TIMEOUT_MS
  for (;;) {
    try {
      fn()
      return
    } catch (error) {
      if ((error as { code?: unknown }).code !== 'SQLITE_BUSY' || Date.now() > deadline) {
        throw error
      }
      Bun.sleepSync(10)
    }
  }
}

/** The real path of a file, so two links to it name the same file; the path as it came when there is none. */
function realPathOf(path: string): string {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

/** A whole number a double holds as a number, a bigger one as its exact digits. */
function exactIntegers(rows: SqlRow[]): SqlRow[] {
  return rows.map(row => Object.fromEntries(Object.entries(row).map(([name, value]) => {
    if (typeof value !== 'bigint') {
      return [name, value]
    }
    const number = Number(value)
    return [name, Number.isSafeInteger(number) ? number : String(value)]
  })))
}

const declaredType = (row: SqlRow) => String(row.type ?? '').toUpperCase()

const sqliteDialect: SqlDialect = {
  param: () => '?',
  quote: quoted,
  always: '1',
  never: '0',
  distinct: (column, param) => `${column} IS NOT ${param}`,
  ieq: (column, next) => `lower(${column}) = lower(${next()})`,
  icontains: (column, next) => `instr(lower(${column}), lower(${next()})) > 0`,
  boolean: value => (value ? 1 : 0),
  columns: async (run, table) => {
    const rows = await run('SELECT name, "notnull" AS required, type, pk FROM pragma_table_info(?)', [table])
    const which = (holds: (row: SqlRow) => boolean) => new Set(rows.filter(holds).map(row => String(row.name)))
    return {
      all: new Set(rows.map(row => String(row.name))),
      nullable: which(row => Number(row.required) === 0 && Number(row.pk) === 0),
      big: new Set(),
      json: which(row => declaredType(row).startsWith('JSON')),
      boolean: which(row => declaredType(row).startsWith('BOOL')),
    }
  },
  isCollision: error => ['SQLITE_CONSTRAINT_PRIMARYKEY', 'SQLITE_CONSTRAINT_UNIQUE'].includes(String((error as { code?: unknown } | null)?.code)),
  collidingColumns: async error => {
    const failed = /^UNIQUE constraint failed: (.+)$/.exec(String((error as { message?: unknown } | null)?.message ?? ''))?.[1]
    if (!failed || failed.startsWith('index ')) {
      return []
    }
    return failed.split(', ').map(column => column.slice(column.indexOf('.') + 1))
  },
  isConflict: () => false,
  forUpdate: '',
  claim: async (run, queues, limit, worker, leaseUntil, now) => (await run(`
    UPDATE newt_job SET status = 'running', locked_by = ?, locked_until = ?, attempts = attempts + 1, updated_at = ?
    WHERE id IN (
      SELECT id FROM newt_job
      WHERE queue IN (${queues.map(() => '?').join(', ')})
        AND ((status = 'pending' AND run_after <= ?) OR (status = 'running' AND locked_until < ?))
      ORDER BY run_after, id
      LIMIT ${limit}
    )
    RETURNING ${JOB_COLUMNS.join(', ')}`, [worker, leaseUntil, now, ...queues, now, now])).sort(byRunAfter),
  upsertQueue: `
    INSERT INTO newt_job_queue (name, event, attempts, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (name) DO UPDATE SET event = excluded.event, attempts = excluded.attempts, last_seen_at = excluded.last_seen_at`,
  statements: script => splitStatements(script, { brackets: true }),
  tableExists: async (run, table) => (await run("SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = ?", [table])).length > 0,
  oddText: async run => {
    const rows = await run("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    const odd = await Promise.all(rows.filter(row => !MIGRATION_TABLES.includes(String(row.name))).map(async row => {
      const table = String(row.name)
      const indexed = await run('SELECT il.name AS idx, ix.name AS col, ix.coll FROM pragma_index_list(?) il, pragma_index_xinfo(il.name) ix WHERE ix.key = 1 ORDER BY il.name, ix.seqno', [table])
      return [
        ...declaredCollations(String(row.sql ?? '')),
        ...indexed.map(each => ({ column: String(each.col ?? each.idx), collation: String(each.coll ?? '') })),
      ].filter(each => ODD_COLLATIONS.has(each.collation.toUpperCase())).map(each => `${table}.${each.column} (${each.collation.toUpperCase()})`)
    }))
    return [...new Set(odd.flat())]
  },
  textHint: 'Leave them as SQLite makes them (BINARY), with no COLLATE NOCASE nor RTRIM: for a comparison that ignores case, there is ieq.',
}

/** A context's database in a SQLite file: <CONTEXT>_DATABASE, or data/databases/<context>/<context>.sqlite; in memory for its tests. */
export function sqlite(): DatabaseAdapter {
  return {
    open: (context, migrations, place) => {
      const path = place === 'memory' ? ':memory:' : Bun.env[`${envNameOf(context)}_DATABASE`] ?? `data/databases/${context}/${context}.sqlite`
      return SqliteDatabase.open({ path, migrations })
    },
  }
}
