import { join }                   from 'node:path'
// --------------------------------------------------------
import { describeServerDatabase } from '../../sql/testing/describe-server-database'
import { PostgresDatabase }       from './postgres-database'

describeServerDatabase('PostgresDatabase', PostgresDatabase, {
  kind: 'postgres',
  url: process.env.POSTGRES_TEST_URL,
  variable: 'POSTGRES_TEST_URL=postgres://user@host:port/db',
}, join(import.meta.dir, '..', 'testing', 'fixtures'))
