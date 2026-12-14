import { readdir }         from 'node:fs/promises'
import { join }            from 'node:path'
// --------------------------------------------------------
import type { SqlDialect } from '../../sql-dialect/sql-dialect'
import type { SqlRun }     from '../../sql-dialect/sql-dialect'

export type MigrationStatus = { applied: string[], pending: string[], changed: string[] }

export interface Migrations {
  up(): Promise<string[]>
  down(): Promise<string | null>
  status(): Promise<MigrationStatus>
}

/** Where migrations run: a transaction that holds a lock while they do, and reads outside one. */
export type MigrationTarget = {
  dialect: SqlDialect
  transaction<T>(lock: string, fn: (run: SqlRun) => Promise<T>): Promise<T>
  read: SqlRun
}

/**
 * The migrations of a database: newt's own, in framework, then the application's, in own. Each one up or down
 * changes the schema, so the records learn their columns again.
 */
export function databaseMigrations(target: MigrationTarget, framework: string, own: string | undefined, schema: { generation: number }): Migrations {
  const newt = new MigrationRunner(target, framework, 'newt_framework_migrations')
  const app = new MigrationRunner(target, own, 'newt_migrations')
  const changing = async <T>(fn: () => Promise<T>) => {
    try {
      return await fn()
    } finally {
      schema.generation++
    }
  }
  return {
    up: () => changing(async () => {
      await newt.up()
      return app.up()
    }),
    down: () => changing(() => app.down()),
    status: () => app.status(),
  }
}

type Named = { version: number, name: string }

type Applied = Named & { checksum: string }

type Script = MigrationPair & { upSql: string, downSql: string }

class MigrationRunner implements Migrations {

  constructor(
    private readonly target: MigrationTarget,
    private readonly folder: string | undefined,
    private readonly table: string,
  ) {}

  async up(): Promise<string[]> {
    const scripts = await this.scripts()
    return this.locked(async run => {
      await this.prepare(run)
      const applied = await this.applied(run)
      const last = applied.at(-1)
      if (last && !scripts.some(script => same(script, last))) {
        throw new Error(`Last applied migration ${migrationName(last)} is not in the migrations folder`)
      }
      const [edited] = changed(applied, scripts)
      if (edited) {
        throw new Error(`Migration ${migrationName(edited)} was changed after it was applied: put its up file back as it was, and make the change a new migration`)
      }
      const pending = pendingOf(applied, scripts)
      for (const script of pending) {
        for (const statement of this.target.dialect.statements(script.upSql)) {
          await run(statement)
        }
        await run(`INSERT INTO ${this.quoted} (version, name, checksum) VALUES (${this.target.dialect.param(1)}, ${this.target.dialect.param(2)}, ${this.target.dialect.param(3)})`, [script.version, script.name, migrationChecksum(script.upSql)])
      }
      return pending.map(migrationName)
    })
  }

  async down(): Promise<string | null> {
    const scripts = await this.scripts()
    return this.locked(async run => {
      await this.prepare(run)
      const last = (await this.applied(run)).at(-1)
      if (!last) {
        return null
      }
      const script = scripts.find(each => same(each, last))
      if (!script) {
        throw new Error(`Migration file for ${migrationName(last)} not found`)
      }
      for (const statement of this.target.dialect.statements(script.downSql)) {
        await run(statement)
      }
      await run(`DELETE FROM ${this.quoted} WHERE version = ${this.target.dialect.param(1)}`, [script.version])
      return migrationName(script)
    })
  }

  async status(): Promise<MigrationStatus> {
    const scripts = await this.scripts()
    const applied = await this.target.dialect.tableExists(this.target.read, this.table) ? await this.applied(this.target.read) : []
    return {
      applied: applied.map(migrationName),
      pending: pendingOf(applied, scripts).map(migrationName),
      changed: changed(applied, scripts).map(migrationName),
    }
  }

  private get quoted(): string {
    return this.target.dialect.quote(this.table)
  }

  private locked<T>(fn: (run: SqlRun) => Promise<T>): Promise<T> {
    return this.target.transaction(`newt_migrations:${this.table}`, fn)
  }

  private async prepare(run: SqlRun): Promise<void> {
    if (!await this.target.dialect.tableExists(run, this.table)) {
      await run(`CREATE TABLE ${this.quoted} (version INTEGER PRIMARY KEY, name VARCHAR(255) NOT NULL, checksum VARCHAR(64) NOT NULL)`)
    }
  }

  private async applied(run: SqlRun): Promise<Applied[]> {
    const rows = await run(`SELECT version, name, checksum FROM ${this.quoted} ORDER BY version`)
    return rows.map(row => ({ version: Number(row.version), name: String(row.name), checksum: String(row.checksum) }))
  }

  private async scripts(): Promise<Script[]> {
    const pairs = await migrationFiles(this.folder)
    return Promise.all(pairs.map(async pair => ({ ...pair, upSql: await Bun.file(pair.up).text(), downSql: await Bun.file(pair.down).text() })))
  }
}

/** Its version, five digits, and its name. */
function migrationName({ version, name }: Named): string {
  return `${String(version).padStart(5, '0')}_${name}`
}

const same = (a: Named, b: Named) => a.version === b.version && a.name === b.name

/** The SHA-256 of a script, whatever its line ends. */
const migrationChecksum = (script: string) => new Bun.CryptoHasher('sha256').update(script.replaceAll('\r\n', '\n')).digest('hex')

/** The applied ones whose up file changed since. */
const changed = (applied: Applied[], scripts: Script[]) =>
  applied.filter(record => scripts.some(script => same(script, record) && migrationChecksum(script.upSql) !== record.checksum))

const pendingOf = (applied: Applied[], scripts: Script[]) => scripts.filter(script => !applied.some(record => record.version === script.version))

/** The up and down scripts of each version in the folder, in order: none for no folder. */
type MigrationPair = Named & { up: string, down: string }

async function migrationFiles(folder: string | undefined): Promise<MigrationPair[]> {
  if (!folder) {
    return []
  }
  let names: string[]
  try {
    names = await readdir(folder)
  } catch (error) {
    throw new Error(`The migrations folder '${folder}' cannot be read`, { cause: error })
  }
  const byVersion = new Map<number, Partial<MigrationPair>>()
  for (const fileName of names.sort()) {
    const match = /^(\d{5})_(.+)_(up|down)\.sql$/.exec(fileName)
    if (!match) {
      if (/_(up|down)\.sql$/.test(fileName)) throw new Error(`Migration ${fileName} is not named as one, 00001_name_up.sql: it would never run`)
      continue
    }
    const [, versionText, name, direction] = match as unknown as [string, string, string, 'up' | 'down']
    const version = Number.parseInt(versionText, 10)
    const pair = byVersion.get(version) ?? { version, name }
    if (pair.name !== name) {
      throw new Error(`Migrations ${migrationName({ version, name: pair.name! })} and ${migrationName({ version, name })} have the same number`)
    }
    pair[direction] = join(folder, fileName)
    byVersion.set(version, pair)
  }
  return [...byVersion.values()].map(pair => {
    if (!pair.up || !pair.down) {
      throw new Error(`Migration ${migrationName(pair as Named)} is missing its ${pair.up ? 'down' : 'up'} file`)
    }
    return pair as MigrationPair
  }).sort((a, b) => a.version - b.version)
}

/** A database once its migrations ran and its text was checked: closed when either fails. */
export async function migrated<D extends { migrations: Migrations, checkText(): Promise<void>, close(): Promise<void> }>(database: D): Promise<D> {
  try {
    await database.migrations.up()
    await database.checkText()
  } catch (error) {
    await database.close()
    throw error
  }
  return database
}
