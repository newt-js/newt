import { afterEach }      from 'bun:test'
import { describe }       from 'bun:test'
import { expect }         from 'bun:test'
import { test }           from 'bun:test'
import { mkdtempSync }    from 'node:fs'
import { mkdtemp }        from 'node:fs/promises'
import { rm }             from 'node:fs/promises'
import { tmpdir }         from 'node:os'
import { join }           from 'node:path'
// --------------------------------------------------------
import { memoryDatabase } from '../../../adapters/database/memory/memory-adapter/memory-adapter'
import { MemoryDatabase } from '../../../adapters/database/memory/memory-database/memory-database'
import { postgres }       from '../../../adapters/database/postgres/postgres-adapter/postgres-adapter'
import { sqlite }         from '../../../adapters/database/sqlite/sqlite-adapter/sqlite-adapter'
import { SqliteDatabase } from '../../../adapters/database/sqlite/sqlite-database/sqlite-database'
import { smtpEmail }      from '../../../adapters/email/smtp/smtp-email/smtp-email'
import { localFiles }     from '../../../adapters/files/local/local-files/local-files'
import { memoryFiles }    from '../../../adapters/files/memory/memory-files/memory-files'
import { s3Files }        from '../../../adapters/files/s3/s3-files/s3-files'
import { PrivateFiles }   from '../../../domain/file-storage/files/private-files/private-files'
import { MemoryCluster }  from '../../cluster/memory-cluster/memory-cluster'
import { MemoryEmail }    from '../../email/memory-email/memory-email'
import { Platform }       from '../../platform/platform/platform'
import { ContextBase }    from './context-base'

const platform = new Platform({ cluster: new MemoryCluster() })
/** A context with no migrations yet: an empty folder. */
const MIGRATIONS = mkdtempSync(join(tmpdir(), 'newt-migrations-'))
const VARIABLES = ['SALES_ORDERS_DATABASE', 'SALES_ORDERS_FILES', 'PUBLIC_URL', 'FILES_SECRET', 'SALES_ORDERS_DATABASE_URL']
let folder: string | null = null

afterEach(async () => {
  for (const name of VARIABLES) delete Bun.env[name]
  if (folder) await rm(folder, { recursive: true, force: true })
  folder = null
})

describe('ContextBase.open', () => {
  test("opens a context's database and its files in memory, for its tests", async () => {
    const { database, storage, router } = await ContextBase.open({ name: 'sales-orders', platform, database: { adapter: sqlite(), migrations: MIGRATIONS }, files: localFiles(), place: 'memory' })

    expect(database).toBeInstanceOf(SqliteDatabase)
    expect(storage.private).toBeInstanceOf(PrivateFiles)
    expect(router.match(new Request('http://localhost/sales-orders/api/files/a'))).toBeNull()
  })

  test("opens a context's SQLite file and its folder on disk where its variables say, and serves its files", async () => {
    folder = await mkdtemp(join(tmpdir(), 'newt-context-base-open-'))
    Object.assign(Bun.env, {
      SALES_ORDERS_DATABASE: join(folder, 'orders.sqlite'),
      SALES_ORDERS_FILES: join(folder, 'files'),
      PUBLIC_URL: 'http://localhost:3000',
      FILES_SECRET: 'x'.repeat(32),
    })
    const { database, storage, router } = await ContextBase.open({ name: 'sales-orders', platform, database: { adapter: sqlite(), migrations: MIGRATIONS }, files: localFiles(), place: 'configured' })

    expect(await Bun.file(join(folder, 'orders.sqlite')).exists()).toBe(true)
    expect(storage.private).toBeInstanceOf(PrivateFiles)
    expect(router.match(new Request('http://localhost/sales-orders/api/files/a'))).not.toBeNull()
    await database.close()
  })

  test('makes its router with its database, for the answers of its idempotent routes', async () => {
    const { router } = await ContextBase.open({ name: 'sales', platform, database: { adapter: memoryDatabase(), migrations: MIGRATIONS }, files: memoryFiles(), place: 'configured' })

    expect(() => router.post('/orders', () => new Response(null), { idempotency: true })).not.toThrow()
  })

  test('opens a database on a server, and files in S3, in memory for the tests', async () => {
    const { database, storage } = await ContextBase.open({ name: 'sales', platform, database: { adapter: postgres(), migrations: MIGRATIONS }, files: s3Files(), place: 'memory' })

    expect(database).toBeInstanceOf(MemoryDatabase)
    expect(storage.private).toBeInstanceOf(PrivateFiles)
  })

  test('closes the database it opened when its files cannot open', async () => {
    const database = new MemoryDatabase()
    let closed = false
    database.close = async () => { closed = true }

    await expect(ContextBase.open({ name: 'sales', platform, database: { adapter: { open: async () => database }, migrations: MIGRATIONS }, files: localFiles(), place: 'configured' })).rejects.toThrow('is not set')
    expect(closed).toBe(true)
  })

  test('opens what sends its emails, in memory for the tests, and one that refuses when it sends none', async () => {
    const options = { database: { adapter: memoryDatabase(), migrations: MIGRATIONS }, files: memoryFiles(), place: 'memory' as const }

    const sends = await ContextBase.open({ name: 'sales', platform, ...options, email: smtpEmail() })
    const sendsNone = await ContextBase.open({ name: 'sales', platform, ...options })

    expect(sends.email).toBeInstanceOf(MemoryEmail)
    expect(sendsNone.email.send({ to: 'a@b.c', subject: 's', text: 't' } as never)).rejects.toThrow('was given nothing to send emails with')
  })

  test('says which variable is missing to open what is configured', async () => {
    expect(ContextBase.open({ name: 'sales-orders', platform, database: { adapter: postgres(), migrations: MIGRATIONS }, files: memoryFiles(), place: 'configured' })).rejects.toThrow('SALES_ORDERS_DATABASE_URL is not set: see .env.example')
  })
})
