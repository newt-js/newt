import { SQL }              from 'bun'
import { describe }         from 'bun:test'
import { expect }           from 'bun:test'
import { test }             from 'bun:test'
import { join }             from 'node:path'
// --------------------------------------------------------
import { freshDatabase }    from '../../sql/testing/fresh-database'
import { PostgresDatabase } from './postgres-database'
import { codePoint }        from './postgres-database'
import { escapedKey }       from './postgres-database'

const server = process.env.POSTGRES_TEST_URL

describe.skipIf(!server)('PostgresDatabase, its text', () => {
  test('refuses to open on a column or an index that does not compare by code point, citext among them, naming each', async () => {
    const fresh = await freshDatabase('postgres', server!)
    try {
      const opening = PostgresDatabase.open({ url: fresh.url, migrations: join(import.meta.dir, '..', 'testing', 'fixtures-odd') })

      await expect(opening).rejects.toThrow('odd.name (und-x-icu), odd.email (citext), odd.odd_nick (ci)')
      await expect(opening).rejects.toThrow('COLLATE "C"')
    } finally {
      await fresh.drop()
    }
  })

  test('opens on a database that does not compare by code point when every column says COLLATE "C", its own tables too', async () => {
    const name = `newt_test_${crypto.randomUUID().replaceAll('-', '')}`
    const admin = new SQL(server!)
    try {
      await admin.unsafe(`CREATE DATABASE "${name}" TEMPLATE template0 LOCALE_PROVIDER icu ICU_LOCALE 'es' LOCALE 'C'`)
      const url = new URL(server!)
      url.pathname = `/${name}`

      const database = await PostgresDatabase.open({ url: url.href, migrations: join(import.meta.dir, '..', 'testing', 'fixtures') })

      await database.close()
    } finally {
      await admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`)
      await admin.close()
    }
  })

  test('takes plain TEXT on a database made with LOCALE C, and refuses it on one that is not', async () => {
    const migrations = join(import.meta.dir, '..', 'testing', 'fixtures-plain')
    const fresh = await freshDatabase('postgres', server!)
    const name = `newt_test_${crypto.randomUUID().replaceAll('-', '')}`
    const admin = new SQL(server!)
    try {
      const database = await PostgresDatabase.open({ url: fresh.url, migrations })
      await database.close()

      await admin.unsafe(`CREATE DATABASE "${name}" TEMPLATE template0 LOCALE_PROVIDER icu ICU_LOCALE 'es' LOCALE 'C'`)
      const url = new URL(server!)
      url.pathname = `/${name}`
      await expect(PostgresDatabase.open({ url: url.href, migrations })).rejects.toThrow("plain.id (the database's es)")
    } finally {
      await admin.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`)
      await admin.close()
      await fresh.drop()
    }
  })
})

describe('codePoint', () => {
  test('goes by the column collation when the column has one', () => {
    expect(codePoint({ collation: 'C', provider: 'i' })).toBe(true)
    expect(codePoint({ collation: 'pg_c_utf8' })).toBe(true)
    expect(codePoint({ collation: 'en_US.utf8', provider: 'b' })).toBe(false)
  })

  test('without a column collation, goes by the database: builtin compares by code point, libc only with a C-like collation, ICU never', () => {
    expect(codePoint({ collation: null, provider: 'b' })).toBe(true)
    expect(codePoint({ collation: null, provider: 'c', databaseCollation: 'POSIX' })).toBe(true)
    expect(codePoint({ collation: null, provider: 'c', databaseCollation: 'en_US.utf8' })).toBe(false)
    expect(codePoint({ provider: 'i', databaseCollation: 'C' })).toBe(false)
  })
})

describe('escapedKey', () => {
  test('leaves a plain key as it is, doubles a backslash and writes a NUL as backslash zero, so two keys never share a text', () => {
    expect(escapedKey('order:42')).toBe('order:42')
    expect(escapedKey('a\\b')).toBe('a\\\\b')
    expect(escapedKey('a\0b')).toBe('a\\0b')
    expect(escapedKey('a\\0b')).not.toBe(escapedKey('a\0b'))
  })
})
