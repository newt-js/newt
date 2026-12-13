import type { TestContext } from '@newt-js/core/application/testing'
import { testContext }      from '@newt-js/core/application/testing'
import { MemoryCluster }    from '@newt-js/core/cluster/memory'
import { SqliteDatabase }   from '@newt-js/core/database/sqlite'
import { join }             from 'node:path'

/** auth's own application, which the first migration creates. */
export const AUTH = '01a1f4f7-41e3-755d-adb7-298eb0bc0198'

export const JSON_HEADERS = { 'content-type': 'application/json' }

/**
 * A test context of auth: its database in memory, with every migration, and its cluster in memory too; its applications
 * at auth.test, and its signing keys sealed by a secret of the tests.
 */
export async function authTestContext(): Promise<TestContext> {
  Bun.env.AUTH_APPLICATIONS_URL = 'http://auth.test'
  Bun.env.AUTH_SIGNING_KEYS_SECRET = Buffer.alloc(32, 7).toString('base64url')
  const database = await SqliteDatabase.open({ path: ':memory:', migrations: join(import.meta.dir, 'migrations') })
  return testContext({ name: 'auth', cluster: new MemoryCluster(), database })
}
