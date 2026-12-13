import type { ReservedSQL } from 'bun'

export type SqlRow = Record<string, unknown>

export type SqlRun = (sql: string, params?: unknown[]) => Promise<SqlRow[]>

/** The columns of a table, by what each holds. */
export type TableColumns = {
  all: Set<string>
  nullable: Set<string>
  big: Set<string>
  json: Set<string>
  boolean: Set<string>
}

/** What a SQL database says its own way: its parameters, quotes, comparisons, errors, and the outbox's claims. */
export type SqlDialect = {
  param(n: number): string
  quote(identifier: string): string
  always: string
  never: string
  distinct(column: string, param: string): string
  ieq(column: string, next: () => string): string
  icontains(column: string, next: () => string): string
  boolean(value: boolean): unknown
  nullsLast?: boolean | undefined
  json?(param: string): string
  parsesJson?: boolean | undefined
  columns(run: SqlRun, table: string): Promise<TableColumns>
  isCollision(error: unknown): boolean
  collidingColumns(error: unknown, run: SqlRun, table: string): Promise<string[]>
  forUpdate: string
  /** Claims jobs its own way, for a database without UPDATE … RETURNING. */
  claim?(run: SqlRun, queues: string[], limit: number, worker: string, leaseUntil: string, now: string): Promise<SqlRow[]>
  upsertQueue: string
  statements(script: string): string[]
  tableExists(run: SqlRun, table: string): Promise<boolean>
  /** The columns and indexes whose text would not compare by code point. */
  oddText(run: SqlRun): Promise<string[]>
  textHint: string
}

/** What a database on a server says besides: how its transactions begin, lock and end. */
export type SqlServerDialect = SqlDialect & {
  begin: string[]
  failedStatementAborts: boolean
  isConflict(error: unknown): boolean
  changed(result: unknown): number
  lock(connection: ReservedSQL, keys: string[], waitMs: number): Promise<void>
  /** What a connection lets go of before it goes back to the pool. */
  release?(connection: ReservedSQL): Promise<void>
  migrationLock(run: SqlRun, key: string): Promise<void>
  committed(result: unknown): void
  /** Whether an error rolled the whole transaction back, not only its statement. */
  rollsBackTransaction?(error: unknown): boolean
}

/** The tables of the migrations, which oddText leaves out. */
export const MIGRATION_TABLES = ['newt_migrations', 'newt_framework_migrations']

/** An identifier in double quotes, as the standard says. */
export const quoted = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`

/** The database's own code of an error, whatever its driver calls it. */
export function errorCode(error: unknown): string {
  const { errno, code } = (error ?? {}) as { errno?: unknown, code?: unknown }
  return String(errno ?? code ?? '')
}

/** Refuses a database whose text would not compare and sort by code point, naming the columns. */
export async function assertCodePointText(dialect: SqlDialect, run: SqlRun): Promise<void> {
  const odd = await dialect.oddText(run)
  if (odd.length > 0) {
    throw new Error(`Text in newt compares and sorts by code point, the same on every database, and these columns would not: ${odd.join(', ')}. ${dialect.textHint}`)
  }
}
