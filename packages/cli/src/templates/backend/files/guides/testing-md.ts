import type { DatabaseKind } from '../../../stores/stores'
import type { Stores }       from '../../../stores/stores'

type TestDatabase = { open: string, close: string, note: string }

const ON_A_SERVER: TestDatabase = {
  open: '  const { database, drop } = await testDatabase(MIGRATIONS)\n  dropDatabase = drop',
  close: 'afterEach(async () => {\n  await context.close()\n  await dropDatabase()\n})',
  note: `Without \`TEST_DATABASE_URL\`, \`src/test-database.ts\` opens a database in memory: fast, but the migrations do not
run. With it, a server where the tests may create and drop databases, each test gets a new one there, with the
context's migrations: run the tests so after writing a migration, and in CI. Never point it at production.`,
}

const TEST_DATABASES: Record<DatabaseKind, TestDatabase> = {
  sqlite: {
    open: "  const database = await SqliteDatabase.open({ path: ':memory:', migrations: MIGRATIONS })",
    close: 'afterEach(() => context.close())',
    note: "Each test opens a new SQLite database in memory and runs the context's migrations on it: the tests check your SQL too.",
  },
  postgres: { ...ON_A_SERVER, note: `${ON_A_SERVER.note}\n\n\`\`\`sh\nTEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres bun test\n\`\`\`` },
  mysql: { ...ON_A_SERVER, note: `${ON_A_SERVER.note}\n\n\`\`\`sh\nTEST_DATABASE_URL=mysql://root:root@localhost:3306/mysql bun test\n\`\`\`` },
  memory: {
    open: '  const database = new MemoryDatabase()',
    close: 'afterEach(() => context.close())',
    note: 'Each test opens a new database in memory.',
  },
}

/** docs/newt/testing.md: a module's tests, its endpoints, and the jobs they make. */
export function testingMd({ database }: Stores): string {
  const { open, close, note } = TEST_DATABASES[database]
  const parts = { testDatabaseOpen: open, testDatabaseClose: close, testDatabaseNote: note }
  return `# Testing

Tests are \`bun test\` files next to what they test. Each command of newt adds its tests to the module's
\`<module>.module.test.ts\`: keep them passing as the module grows, and add one for each rule you write.

- \`bun run test\`: every test. \`bun test src/contexts/work/modules/note\`: one module. \`bun test -t "archives"\`: by name.
- \`src/index.test.ts\` starts the whole backend in memory and checks its health.

## A module's test

The generated test builds the context's modules around a database of its own for each test, and calls the use cases
as functions:

\`\`\`ts
beforeEach(async () => {
${parts.testDatabaseOpen}
  context = testContext({ name: 'work', cluster: new MemoryCluster(), database })
  router = context.base.router
  signedIn = true
  router.authenticateWith(async () => signedIn ? { userId: 'tester' } : null)
  const composed = Work_Context.initialize(context.base)
  notes = composed['note']
  workspaces = composed['workspace']
})

${parts.testDatabaseClose}
\`\`\`

\`composed['note']\` reaches the module the context keeps in a private field. Test through use cases and endpoints,
never through a repository. A module given something of outside (a client in memory in place of its own) is built by
its test instead, with the modules it uses: of those, a test may import \`<m>.module.ts\`. Its context mounts no
endpoints then: the test does, those of the module and of the modules it uses:
\`router.mount([...workspace.api.endpoints, ...notes.api.endpoints])\`.

${parts.testDatabaseNote}

## Use cases

\`\`\`ts
test('archives a note once', async () => {
  const created = await notes.create({ name: 'First' })

  const archived = await notes.archive({ id: created.id })

  expect(archived.archivedAt).not.toBeNull()
  await expect(notes.archive({ id: created.id })).rejects.toThrow(NoteArchived)
})
\`\`\`

- Who calls: a use case called directly runs with nobody signed in. One that reads \`currentActor()\` runs inside
  \`runAsActor({ userId: 'ana' }, () => notes.create(…))\`.
- An account's scope: \`await workspaceScope.run(workspace.id, () => notes.create({ name: 'First' }))\`.

## Endpoints

\`router.answer(request)\` runs a request through the router, with no server:

\`\`\`ts
function call(method: string, path: string, body?: unknown) {
  const url = \`http://backend.test\${router.prefix}\${path}\`
  const init = body === undefined
    ? { method }
    : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
  return router.answer(new Request(url, init))
}

const response = await call('POST', \`/workspaces/\${workspace.id}/notes\`, { name: 'Second' })
expect(response?.status).toBe(201)
\`\`\`

\`signedIn = false\` before a request tests who has not signed in: a private endpoint answers 401.

## Workers, flows and tasks

Jobs do not run on their own in a test. \`await context.settle()\` runs every job that is due, and those they make,
until none is left:

\`\`\`ts
await workspaces.archive({ id: workspace.id })
await context.settle()

const read = await workspaceScope.run(workspace.id, () => notes.get(note.id))
expect(read.archivedAt).not.toBeNull()
\`\`\`

- \`context.clock\` stands still: \`context.clock.advance(ms)\` and \`context.clock.set(iso)\` move it.
- A task: \`await context.base.schedules.tick()\`, advance the clock past its time, \`tick()\` again, then \`settle()\`.
- A failed job is retried after 10 seconds, doubling: advance the clock and settle again, or pass
  \`worker: { backoffMs: 0 }\` to \`testContext\`.
- \`context.email.sent\` holds the emails sent; none goes out.
- \`await context.base.database.outbox.list()\` lists the jobs, each with its \`queue\`
  (\`note.archiveInWorkspace_on_workspace.archived\`) and \`status\` (\`pending\`, \`running\`, \`done\`, \`dead\`).

Assert on what the use cases return, not on the jobs, whenever you can.
`
}
