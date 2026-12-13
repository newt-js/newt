import { join }                   from 'node:path'
// --------------------------------------------------------
import { describeServerDatabase } from '../../sql/testing/describe-server-database'
import { MysqlDatabase }          from './mysql-database'

describeServerDatabase('MysqlDatabase', MysqlDatabase, {
  kind: 'mysql',
  url: process.env.MYSQL_TEST_URL,
  variable: 'MYSQL_TEST_URL=mysql://user@host:port/db',
}, join(import.meta.dir, '..', 'testing', 'fixtures'))
