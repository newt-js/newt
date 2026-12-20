import type { DatabaseKind } from '../../../stores/stores'
import type { Stores }       from '../../../stores/stores'

const NEXT_PAIR = `3. Write the next migration pair in \`src/contexts/<context>/migrations/\`: \`<number>_<name>_up.sql\` and
   \`<number>_<name>_down.sql\`, the number one above the highest there and the name of what it changes.
   The table is the module's name in snake_case, and each column its field in snake_case: \`archivedAt\` is \`archived_at\`.
`

const NEVER_EDITED = `A migration that already ran is never edited: the database refuses to open. Write a new one.
One \`newt add module\` just wrote, which no database has run yet (not even \`bun run dev\`), may still be edited.`

const NOT_NULL = (column: string) => `A field that is not \`.nullable()\` is \`NOT NULL\`; one added to a table with rows needs a \`DEFAULT\` too:
\`ADD COLUMN note_count ${column} NOT NULL DEFAULT 0\`.`

type Dialect = { table: string, text: string, types: [string, string][], tests: string }

const SERVER_TESTS = 'The module tests run on a database in memory and skip the migrations, unless `TEST_DATABASE_URL` is set:\nrun them with it after writing one (see [testing.md](testing.md)).'

const DIALECTS: Record<Exclude<DatabaseKind, 'memory'>, Dialect> = {
  sqlite: {
    table: '"note"',
    text: 'TEXT',
    types: [['a string, an id or a date', '`TEXT`'], ['a whole number', '`INTEGER`'], ['a number with decimals', '`REAL`'], ['a boolean', '`BOOLEAN`'], ['an array or an object', '`JSON`']],
    tests: 'The tests run the migrations, so a wrong one fails them.',
  },
  postgres: {
    table: '"note"',
    text: 'TEXT COLLATE "C"',
    types: [['a string, an id or a date', '`TEXT COLLATE "C"`: every text column, or the database refuses to open'], ['a whole number', '`integer`, or `bigint` beyond 2^31'], ['a number with decimals', '`double precision`'], ['a boolean', '`boolean`'], ['an array or an object', '`jsonb`']],
    tests: SERVER_TESTS,
  },
  mysql: {
    table: '`note`',
    text: 'VARCHAR(255) COLLATE utf8mb4_0900_bin',
    types: [['a string or a date', '`VARCHAR(255) COLLATE utf8mb4_0900_bin`: every text column, or the database refuses to open'], ['an id', '`VARCHAR(64) COLLATE utf8mb4_0900_bin`'], ['a whole number', '`INT`, or `BIGINT` beyond 2^31'], ['a number with decimals', '`DOUBLE`'], ['a boolean', '`BOOLEAN`'], ['an array or an object', '`JSON`']],
    tests: SERVER_TESTS,
  },
}

/** Step 3 of adding a field, in the SQL of the backend's database: none on a database in memory. */
function migrations(database: DatabaseKind): string {
  if (database === 'memory') {
    return '3. Nothing more: this backend keeps its data in memory, with no tables and no migrations. It is gone when it stops.\n'
  }
  const { table, text, types, tests } = DIALECTS[database]
  const rows = types.map(([field, column]) => `| ${field} | ${column} |`).join('\n')
  return `${NEXT_PAIR}
\`\`\`sql
-- 00003_note_archived_at_up.sql
ALTER TABLE ${table} ADD COLUMN archived_at ${text};
-- 00003_note_archived_at_down.sql
ALTER TABLE ${table} DROP COLUMN archived_at;
\`\`\`

${tests} ${NEVER_EDITED}

| A field that is | Is a column |
|---|---|
${rows}

${NOT_NULL(database === 'mysql' ? 'INT' : 'INTEGER')}
`
}

/** docs/newt/data.md: fields and contract, migrations, reads, saves and the ids of other modules. */
export function dataMd({ database }: Stores): string {
  const parts = { migrations: migrations(database) }
  return `# Data: fields, contract, migrations, reads and references

## The fields and the contract

A module's data is in two files, with zod. \`<module>.fields.ts\` is what its entity is: its fields and the rules of
each, which the entity checks on every change.

\`\`\`ts
export const NoteFields = z.object({
  id: NoteId.schema(),
  name: z.string().trim().min(1).max(100),
  archivedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
\`\`\`

\`<module>.contract.ts\` is what crosses the module: the DTO it gives, then the input of each use case, in the order of
its methods, then how it is searched. Each schema has its type on the next line, with its name:

\`\`\`ts
export type NoteDTO = DTO<typeof NoteFields>

export const NoteCreateInput = z.object({
  name: NoteFields.shape.name,
})
export type NoteCreateInput = z.input<typeof NoteCreateInput>

export const NoteFilter = defineFilter({ … }, { sort: ['name', 'createdAt'] })
export type NoteFilter = z.input<typeof NoteFilter.schema>

export type NoteSort = z.input<typeof NoteFilter.sortSchema>
\`\`\`

- The fields name \`id\`, \`createdAt\` and \`updatedAt\`; dates are ISO strings (\`now().toISOString()\`).
- They are a \`z.object\`, never \`z.looseObject\` or \`.passthrough()\`.
- An input takes each field from them, \`NoteFields.shape.name\`, so each rule is written once. Inputs are
  \`z.input\`; the DTO is \`DTO<…>\`, the entity's JSON: each value object as its value (\`NoteId.schema()\` is a
  \`NoteId\` in the entity, a string in its DTO and row). What a use case gives that is not the DTO is
  \`<Module><UseCase>Output\`.
- The entity and its events import the fields; the module, its api and its \`index.ts\`, the contract.
- Both import only \`zod\`, \`@newt-js/core\`, its own \`attributes/\`, and DTO types of other modules from their
  folder (\`import type { WorkspaceDTO } from '../workspace'\`); the contract also its own fields.

## Adding a field

1. Add it to the fields, and to the inputs that take it.
2. Give it a value in the entity's \`create\` if callers do not send it (\`archivedAt: null\`).
${parts.migrations}

## Reading

A repository reads with criteria, a plain object keyed by the row's fields:

\`\`\`ts
const [note] = await this.repository.find({ id }, { limit: 1 })
const open = await this.repository.find({ archivedAt: null }, { orderBy: [{ field: 'name' }] })
const recent = await this.repository.find({ createdAt: { gte: since } })
const either = await this.repository.find({ or: [{ name: 'A' }, { name: 'B' }] })
const total = await this.repository.count({ archivedAt: null })
const page = await this.repository.paginate({}, page, { newestFirst: true })
\`\`\`

These are the repository's criteria, inside a module. Another module's \`find\` takes its filter's shape instead
(see below): \`{ id }\`, or \`{ field: 'id', op: 'in', value: ids }\`.

Operators: \`eq\`, \`ne\`, \`in\`, \`gt\`, \`gte\`, \`lt\`, \`lte\`, \`ieq\` (equal, ignoring case),
\`icontains\` (holds it, ignoring case: what a list's search box asks). A field set to \`undefined\` is left out;
\`{}\` matches every row. A page is \`{ items, nextCursor?, total? }\`, read with \`{ size, cursor? }\`;
\`mapPage(page, each => each.toDTO())\` maps it.

The repository has no methods of its own: \`find\`, \`count\`, \`paginate\`, \`persist\` and \`purge\` are all it offers, and
use cases build what they need from them.

### What clients may filter by

The module's filter says which fields a client may read by, with which operators, and sort by:

\`\`\`ts
export const NoteFilter = defineFilter({
  id: { field: 'id', value: NoteId.schema(), ops: ['eq', 'in'] },
  name: { field: 'name', value: z.string(), ops: ['eq', 'ieq', 'icontains'] },
  archived: { field: 'archivedAt', value: z.string().nullable(), ops: ['eq', 'ne'] },
}, { sort: ['name', 'createdAt'] })
\`\`\`

\`NoteFilter.toCriteria(filter)\` and \`NoteFilter.toOrder(sort)\` turn what a client sent into criteria, as the
generated \`find\`, \`paginate\` and \`count\` do. A client sends \`{ "name": "Todo" }\`, or
\`{ "or": [{ "field": "name", "op": "ieq", "value": "todo" }] }\`.

## Saving

\`persist(entity)\` or \`persist([a, b])\` writes them in one transaction, with the events they tracked. A save checks
each row's \`version\`: if someone saved it since it was read, the use case runs again from the start.

A save whose rule reads other rows (at most 100 open notes in a workspace) reads them in a hook, and names a guard,
so two saves of the same workspace take turns:

\`\`\`ts
await this.repository.persist(note, {
  guard: [\`workspace:\${workspaceId}\`],
  before: async () => {
    if (await this.repository.count({ archivedAt: null }) >= 100) {
      throw new WorkspaceFull()
    }
  },
})
\`\`\`

A value that must be unique among many is a unique index in a migration: a taken one throws \`DuplicateValue\` (409).

## Ids of other modules

A note keeps the id of its workspace. That id is a value object of \`note\`'s own, with the same name as the
workspace's, \`attributes/workspace-id.ts\`:

\`\`\`ts
export class WorkspaceId extends Uuid {

  declare private readonly isWorkspaceId: true

}
\`\`\`

It is a class of its own, not \`workspace\`'s: hand \`workspace\` its value, \`workspaceId.value\`.

A use case never returns that id: it returns the workspace in its place. Declare the reference in the contract:

\`\`\`ts
// note.fields.ts
export const NoteFields = z.object({
  id: NoteId.schema(),
  workspaceId: WorkspaceId.schema(),
  // …
})

// note.contract.ts: { id, workspace, … }, the workspace in place of its id
import type { WorkspaceDTO } from '../workspace'

export type NoteReferences = { workspaceId: WorkspaceDTO }
export type NoteDTO = Resolved<DTO<typeof NoteFields>, NoteReferences>
\`\`\`

The entity takes it as its third type, and is given the workspace, never its id alone:

\`\`\`ts
export class Note extends Entity<typeof NoteFields, typeof NoteFields, NoteReferences> {
  // …
  static create(props: {
    name: string,
    workspace: WorkspaceDTO,
  }): Note {
    const note = new Note({ ...props, archivedAt: null }, true)
    note.trackEvent(new Note_Created(note.data))
    return note
  }
}
\`\`\`

Events carry \`this.data\`, which keeps the id; \`toDTO()\` has the workspace in its place.

The repository loads them on every read, through the other module's \`find\`, which its module gives it:

\`\`\`ts
// note.repository.ts: the references come from the entity, so it is still Repository<Note>
export class Note_Repository extends Repository<Note> {

  constructor(base: ContextBase, references: Loads<NoteReferences>) {
    super(base, 'note', { scope: 'none', references })
  }

}

// note.module.ts, in initialize
const repository = new Note_Repository(base, {
  workspaceId: ids => deps.workspace.find({ field: 'id', op: 'in', value: ids }),
})
\`\`\`

A use case that takes the id reads the workspace in one call and hands it with \`referenced\`, which answers 400
when it does not exist:

\`\`\`ts
const { name, workspaceId } = NoteCreateInput.parse(input)
const workspaces = await this.deps.workspace.find({ id: workspaceId.value })
const note = Note.create({ name, workspace: referenced(workspaces, workspaceId, 'workspace') })
\`\`\`

An id from elsewhere (a scope, an endpoint's param) is checked first, with this module's own value object:
\`new WorkspaceId(currentWorkspaceId())\`.

Load all the references of a list in one call (\`{ field: 'id', op: 'in', value: ids }\`), never one call per item.
The module needs the other as a dependency first: \`bunx newt add deps work/note workspace\`.

## Soft delete and scopes

A repository's options: \`scope\` (required: \`'none'\`, or the account its rows belong to, see
[http.md](http.md#data-of-one-account)), \`softDelete: true\` (a deleted entity keeps its row with a \`deleted_at\`;
reads skip it) and \`references\`.
`
}
