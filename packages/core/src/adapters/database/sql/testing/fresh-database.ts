import { SQL } from 'bun'

export type FreshDatabase = { url: string, drop(): Promise<void> }

/** How each server creates and drops a database of its own. */
const STATEMENTS = {
  postgres: { create: (name: string) => `CREATE DATABASE "${name}"`, drop: (name: string) => `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)` },
  mysql: { create: (name: string) => `CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin`, drop: (name: string) => `DROP DATABASE IF EXISTS \`${name}\`` },
}

/** A database of its own on the server, for one test file: its URL, and how to drop it once done. */
export async function freshDatabase(server: keyof typeof STATEMENTS, serverUrl: string): Promise<FreshDatabase> {
  const name = `newt_test_${crypto.randomUUID().replaceAll('-', '')}`
  const statements = STATEMENTS[server]
  const unsafe = async (statement: string) => {
    const admin = new SQL(serverUrl)
    try {
      await admin.unsafe(statement)
    } finally {
      await admin.close()
    }
  }
  await unsafe(statements.create(name))
  const url = new URL(serverUrl)
  url.pathname = `/${name}`
  return { url: url.href, drop: () => unsafe(statements.drop(name)) }
}
