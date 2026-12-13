import { expect }       from 'bun:test'
import { test }         from 'bun:test'
// --------------------------------------------------------
import { DEFAULT_PORT } from './backend-options'
import { portOf }       from './backend-options'
import { storesOf }     from './backend-options'

test('the port given', () => {
  expect(portOf('3010')).toBe(3010)
})

test('the default port when none is given', () => {
  expect(portOf(undefined)).toBe(DEFAULT_PORT)
})

test('refuses what is not a port', () => {
  for (const given of ['', 'abc', '0', '65536', '30.5', '-1']) {
    expect(() => portOf(given)).toThrow(`'${given}' is not a port`)
  }
})

test('sqlite, local files and a cluster in memory when none is given', () => {
  expect(storesOf({})).toEqual({ cluster: 'memory', database: 'sqlite', files: 'local' })
})

test('the ones given', () => {
  expect(storesOf({ cluster: 'valkey', db: 'postgres', files: 's3' })).toEqual({ cluster: 'valkey', database: 'postgres', files: 's3' })
  expect(storesOf({ cluster: 'memory' }).cluster).toBe('memory')
})

test('refuses one there is not, saying which there are', () => {
  expect(() => storesOf({ db: 'mongo' })).toThrow("'mongo' is not a database: sqlite, postgres, mysql, memory")
  expect(() => storesOf({ files: 'ftp' })).toThrow("'ftp' is not a storage for files: local, s3, memory")
  expect(() => storesOf({ cluster: 'redis' })).toThrow("'redis' is not a cluster: memory or valkey")
})
