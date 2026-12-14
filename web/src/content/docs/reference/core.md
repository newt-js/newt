---
title: "@newt-js/core"
description: Every class, function and type that @newt-js/core exports, grouped by topic.
sidebar:
  order: 1
---

`@newt-js/core` is the framework itself: the pieces your modules are made of, and the adapters that keep and serve them. Come here for the exact signature or default of anything you import from it; each section links to the page that explains the idea.

## Entry points

| Import from | What it holds |
|---|---|
| `@newt-js/core` | The domain: entities, value objects, use cases, repositories, filters, pages, events, errors, actor, scope, clock, files, emails, modules, flows, agents, observability. |
| `@newt-js/core/application` | What runs the domain: contexts, where they keep their data, database and outbox interfaces, platform, logs, worker, schedules, rate limits, agent modules, the description of an app. |
| `@newt-js/core/application/testing` | Test helpers. See [Testing API](/reference/testing/). |
| `@newt-js/core/http` | The router, the server, and how contexts run. See [HTTP API](/reference/http/). |
| `@newt-js/core/database/sqlite` · `/postgres` · `/mysql` · `/memory` | Databases. See [Adapters](#adapters). |
| `@newt-js/core/files/local` · `/s3` · `/memory` | File storage. |
| `@newt-js/core/email/smtp` · `/memory` | Sending [emails](/concepts/email/). |
| `@newt-js/core/cluster/memory` · `/valkey` | What several instances share. |
| `@newt-js/core/agent/anthropic` · `/claude-code` · `/scripted` | [Agents](#agents). |

`zod` 4 is a peer dependency. `nodemailer` (for `email/smtp`) and `@anthropic-ai/sdk` (for `agent/anthropic`) are optional peer dependencies: install them only if you use those entry points.

## Entities

See [Entities](/concepts/entities/).

### `Entity<TSchema, TPublic = TSchema, TReferences = {}>`

The base class of an entity: data checked by a zod schema, with an id, a version and the events it tracks.

```ts title="src/contexts/tasks/modules/task/task.ts"
export class Task extends Entity<typeof TaskFields> {

  private constructor(input: EntityInput<z.input<typeof TaskFields>>, isNew: boolean) {
    super(TaskFields, input, isNew)
  }

}
```

| Member | Kind | What it does |
|---|---|---|
| `constructor(schema, input, isNew, publicSchema?)` | protected | Parses `input` with `schema`. A new entity gets an id (UUID v7) when it has none, and `createdAt`/`updatedAt` from the clock. One read from storage needs its `version`. `publicSchema` picks the fields `toDTO()` shows. With `TReferences`, `input` takes the entities it references (`customer`) and keeps their ids (`customerId`). |
| `id` | getter | The entity's id. |
| `version` | getter | `0` when new; goes up by one on every save. |
| `isNew` | getter | `true` until its first save. |
| `isDeleted` | getter | `true` after `markAsDeleted()`. |
| `hasPendingChanges` | getter | New, marked as deleted, or changed since read. |
| `data` | protected getter | The current fields. |
| `change(partial)` | protected | Sets the fields given, `undefined` ones left as they are, and parses them again. Bumps `updatedAt` when something changed. Returns the fields that changed. |
| `markAsDeleted()` | protected | Marks it for deletion at the next save. |
| `trackEvent(event)` | protected | Keeps an event to publish when it is saved. A second event with the same name replaces the first. |
| `getChanges()` | method | The changed fields, or `null`. |
| `getPrevious()` | method | The values those fields had when read, or `null`. |
| `hasChanged(field)` | method | Whether `field` changed (always `true` when new). |
| `toDTO()` | method | A copy of its fields, only the public ones when there is a `publicSchema`, with the entities it references in place of their ids. |

Rules the constructor checks on the schema: it names `createdAt` and `updatedAt`, and it does not keep unknown fields (`z.looseObject`, `.catchall`, `.passthrough`). A public schema only has fields of the schema.

:::caution
These checks run when the first entity is built, not at startup. A schema without `createdAt` and `updatedAt`, or made with `z.looseObject`, fails on the first `create` or read.
:::

### Types

| Export | Signature | Meaning |
|---|---|---|
| `EntityInput<T>` | `Omit<T, 'id' \| 'createdAt' \| 'updatedAt'> & { id?, createdAt?, updatedAt?, version? }` | What an entity's constructor takes. |
| `EntitySchema` | `z.ZodObject<{ id, createdAt, updatedAt, … }>` | The shape an entity schema has. |

### Entity errors

Programming mistakes, not answers to a client. All extend `EntityError extends Error`.

| Class | Thrown when |
|---|---|
| `InvalidEntity(entity, id, zodError, field?)` | The data does not pass the schema. |
| `UnknownEntityField(field, reason?)` | `change()` gets a field the schema does not have, or `createdAt`/`updatedAt`. |
| `DeletedEntityNotChangeable` | `change()` on an entity marked as deleted. |
| `EntityAlreadyDeleted` | `markAsDeleted()` twice. |
| `NewEntityNotDeletable` | `markAsDeleted()` on an entity never saved. |
| `EventWithoutChange(entity, id, events)` | Saving an entity that tracked events but changed nothing. |
| `SaveRolledBack(entity, id)` | Saving again an entity whose save rolled back. Read it again. |

## Value objects

See [Value objects](/concepts/value-objects/).

### `ValueObject<T>`

A value of the domain, to extend. Its class says what it holds, `rules`, and holds the logic of it, as methods. A subclass is all its parent is, and narrows its rules or adds its own.

```ts
abstract class ValueObject<T extends Primitive> {           // Primitive: string | number | boolean
  static readonly rules: z.ZodType<Primitive, Primitive>
  static invalid(value: unknown): KnownError                // InvalidValue (invalid_value) by default
  static schema(): z.ZodType<InstanceType<this>, …>         // the object in an entity, the value as JSON
  constructor(value: T)                                     // checks it with rules, or throws invalid(value)
  readonly value: T
  equals(other: ValueObject<Primitive> | null | undefined): boolean
  toJSON(): T
  toString(): string
}
```

`new X(value)` throws what `invalid` returns. `equals` is true for the same value of the same class; never compare with `===`. `declare private readonly isX: true` makes a class a type of its own.

```ts title="src/contexts/tasks/modules/task/attributes/priority.ts"
export class Priority extends Text {

  declare private readonly isPriority: true

  static override readonly rules = z.string().trim().min(1).max(100)

  static override invalid(value: unknown): InvalidPriority {
    return new InvalidPriority(String(value))
  }

  isUrgent(): boolean {
    return this.value.startsWith('A')
  }

}
```

### Built-in value objects

Each is a class: use it as it is, or extend it (`class TaskId extends Uuid`, `class DueDate extends Day`, `class Slug extends Key` with its own `rules`). What makes one makes it of the class it is called on: `TaskId.generate()` is a `TaskId`.

| Export | Extends | Accepts | Its own members | Error (`code`) |
|---|---|---|---|---|
| `Text` | `ValueObject` | Any string (a subclass narrows it). | `length`, `isEmpty()` | `InvalidValue` (`invalid_value`) |
| `Uuid` | `Text` | A UUID v7. | `static generate()` | `InvalidUuid` (`invalid_uuid`) |
| `Key` | `Text` | 1–200 of `A-Z a-z 0-9 . _ : -` (or a subclass's `rules`). | — | `InvalidKey` (`invalid_key`) |
| `Email` | `Text` | An email, trimmed and lower-cased, up to 254 characters. | `domain` | `InvalidEmail` (`invalid_email`) |
| `SearchText` | `Text` | Text, trimmed, up to 100 characters, empty too. | — | `InvalidSearchText` (`invalid_search_text`) |
| `SecretToken` | `Text` | 43 base64url characters. | `static generate()` (32 random bytes), `hash()` (SHA-256, hex) | `InvalidSecretToken` (`invalid_secret_token`) |
| `Day` | `ValueObject` | An ISO date, `2026-12-31`. | `static today()` (UTC), `isBefore(day)`, `isAfter(day)`, `addDays(days)`, `toDate()` | `InvalidValue` (`invalid_value`) |
| `Instant` | `ValueObject` | An ISO 8601 date and time, `2026-12-31T23:59:59.000Z`. | `static now()`, `isBefore(instant)`, `isAfter(instant)`, `toDate()` | `InvalidValue` (`invalid_value`) |

### `plain(value)`, `Plain<T>`, `DTO<Schema>`

| Export | What it is |
|---|---|
| `plain(value)` | The value as JSON: each value object in it, at any depth, its `value`. |
| `Plain<T>` | The type `plain` returns: each value object, its value, branded with its class, so an `OrderId`'s is no `UserId`'s. |
| `DTO<Schema>` | `Plain<z.output<Schema>>`: what a schema's objects are as JSON, in a row, a DTO or an event. `DTO<typeof TaskFields>`. |

## Use cases

See [Use cases](/concepts/use-cases/).

### `@UseCase(options?)`

A method decorator. It runs the method through the module's `UseCaseRunner`: named `<module>.<method>`, observed, and retried on a concurrency conflict.

```ts
@UseCase()
async create(input: TaskCreateInput): Promise<TaskDTO> { … }
```

| Option (`UseCaseOptions`) | Default | Meaning |
|---|---|---|
| `retryOnConflict` | `true` | `false` turns off retries for the whole call. Retries happen at the outermost use case, so a use case called by another with `false` stops the outer one retrying too. |

### `UseCaseRunner`

Runs use cases for one context. `ContextBase` makes one; you rarely build it.

| Option (`UseCaseRunnerOptions`) | Default | Meaning |
|---|---|---|
| `context` | `''` | The context's name. |
| `observability` | `noObservability` | Where each run is reported. |
| `writeRule` | `'error'` | A use case that saves another module outside a worker, or two modules in one transaction. |
| `guardRule` | `'error'` | A save that read tables but guards nothing. |
| `clock` | — | The clock its use cases see. |
| `conflictRetries` | `{ times: 3, duplicates: 1, backoffMs: 10 }` | How often to retry on a conflict. |
| `inbox` | — | Where a reaction's use case records the event it received, so it is not run twice. `ContextBase` gives one. |
| `flows` | — | The context's `Flows`. `ContextBase` gives them. |

Members: `run(name, fn, options?)`, `receive()`, `checkWriteRule()`, `checkOneModulePerTransaction(saved)`, `checkGuardRule(tables)`, `registry`, `context`, `inbox`, `flows`.

### Related exports

| Export | Signature | Meaning |
|---|---|---|
| `UseCaseOptions` | `{ retryOnConflict?: boolean }` | Options of `@UseCase`. |
| `WriteRule`, `GuardRule` | `'off' \| 'warn' \| 'error'` | How a broken rule is reported: ignored, logged once, or thrown. |
| `ConflictRetries` | `{ times, duplicates, backoffMs }` | `times`: retries in all. `duplicates`: how many of them may follow a `DuplicateValue`. `backoffMs`: base wait, random, growing with each try. |
| `DEFAULT_CONFLICT_RETRIES` | `{ times: 3, duplicates: 1, backoffMs: 10 }` | |
| `conflictRetries(given?)` | `(Partial<ConflictRetries>) => ConflictRetries` | Fills defaults and checks the values. |

## Repositories

See [Repositories, filters and pagination](/concepts/repositories/).

### `Repository<E, Row = RowOf<E>, D = RepositoryDeps>`

Reads and saves one kind of entity in one table.

```ts title="src/contexts/tasks/modules/task/task.repository.ts"
export class Task_Repository extends Repository<Task> {

  constructor(base: ContextBase) {
    super(base, 'task', { scope: 'none' })
  }

  protected toEntity(row: ResolvedRow<Task>): Task {
    return Task.fromDTO(row)
  }

}
```

| Member | Signature | What it does |
|---|---|---|
| `constructor` | `(deps: D, records: Records<Row>, options: RepositoryOptions<Row, ReferencesOf<E>>)` | |
| `toEntity` | `protected abstract (row: ResolvedRow<E, Row>) => E` | Builds the entity from a row, with the entities its entity references in place of their ids. |
| `toRow` | `protected (entity: E) => NewRow<Row>` | The row to insert. Override to store other columns. |
| `toChanges` | `protected (entity: E) => Partial<NewRow<Row>>` | The columns to update. |
| `find` | `(criteria?, options?: ReadOptions<Row>) => Promise<E[]>` | Entities that match. |
| `count` | `(criteria?, { everyScope? }) => Promise<number>` | How many match. |
| `count` | `(criteria, { by: fields, everyScope? }) => Promise<RowCount[]>` | How many per value of `fields`. |
| `paginate` | `(criteria, page: PageRequest, { newestFirst?, everyScope? }) => Promise<Page<E>>` | One page, by id, with `total`. |
| `persist` | `(entities: E \| E[], hooks?: SaveHooks) => Promise<void>` | Saves new, changed and deleted entities in one transaction, then publishes their events. |
| `purge` | `(criteria) => Promise<number>` | Deletes rows that match, without entities. Returns how many. |

| Option (`RepositoryOptions`) | Default | Meaning |
|---|---|---|
| `scope` | required | `'none'`, or `{ field, current: () => string }`: every read is filtered by `field = current()`, and a save outside it throws. |
| `softDelete` | `false` | A delete sets `deletedAt` instead of removing the row; reads skip those rows. |
| `references` | required when its entity has references | `Loads<References>`: how each entity its entity references loads. Every read resolves them, once per reference for all its rows. See [References to other modules](/concepts/repositories/#references-to-other-modules). |

`ReadOptions<Row>` is `{ orderBy?: { field, direction?: 'asc' \| 'desc' }[], limit?: number, everyScope?: boolean }`. `everyScope: true` reads past the scope. `RowOf<E>` is the row an entity is kept in, read from its schema: its fields as JSON and its `version`. `ResolvedRow<E>` is the row `toEntity` takes, with the entities its entity references in place of their ids; `ReferencesOf<E>` is what an entity references.

`SaveHooks` is `{ before?, after?, guard?, defer? }`. `guard` names the keys to lock while saving (on Postgres and MySQL). `after` needs a `guard`. `defer` takes the [flows](/concepts/flows/) of the module to run once the save commits, kept in its transaction: `this.flow(this.countDone, input, { key })`.

### `BaseRepository<E, D>`

The base of `Repository`, for repositories that do not map one table. It gives `protected save(entities, write, hooks?)` and `protected saveRows(write, { guard? })`.

### Storage interfaces

What a database adapter offers. You use them through `base.database`.

| Export | Members |
|---|---|
| `Records<Row>` | `find(criteria?, options?)`, `count(criteria?)`, `countBy(criteria, fields)`, `insert(row)`, `update(id, version, changes)`, `delete(id, version)`, `deleteMany(criteria)` |
| `Transactions` | `run(fn)`, `save(fn)`, `guard(keys, { waitMs? })`, `afterRollback(fn)` |
| `RepositoryDeps` | `{ transactions, bus: EventPublisher, useCaseRunner? }`. `ContextBase` is one. |
| `StoredRow` | `{ id: string, version: number }` |
| `NewRow<Row>` | `Omit<Row, 'version'>` |
| `RowCount<Row, K>` | `Pick<Row, K> & { count: number }` |
| `FindOptions<Row>` | `{ orderBy?, limit? }` |
| `RepositoryScope<Row>` | `{ field, current: () => string }` |
| `SaveInProgress` | `{ modules: Set<string>, read: Set<string> }` |
| `GuardOptions` | `{ waitMs?: number }` |

### Storage errors and helpers

| Export | Meaning |
|---|---|
| `TextWithNul` | `ValidationError`, code `text_with_nul`: a value holds a NUL character or a lone surrogate. |
| `holdsNul(value)` | Whether a value (deep) holds such text. |
| `GuardTimeout` | A guard waited `waitMs` for keys another transaction held. |
| `TransactionSpoiled` | A save inside the transaction failed, so the whole transaction rolls back. |

## Filters and criteria

See [Repositories, filters and pagination](/concepts/repositories/).

### `defineFilter(fields, limits?)`

Declares which fields a client may filter by, with which operators, and what it may sort by.

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
export const TaskFilter = defineFilter({
  id: { field: 'id', value: TaskId.schema(), ops: ['eq', 'in'] },
  name: { field: 'name', value: z.string(), ops: ['eq', 'ieq'] },
}, { sort: ['name', 'createdAt'] })
```

| Limit (`FilterLimits`) | Default | Meaning |
|---|---|---|
| `sort` | `[]` | Fields a list may be sorted by (up to 3 at once). |
| `maxDepth` | `3` | How deep `and`/`or` groups nest. |
| `maxConditions` | `20` | Conditions in one filter. |

An `in` takes up to 100 values. The filter accepts two forms: plain equality (`{ name: 'Write docs' }`, for fields with `eq`) or a tree (`{ field, op, value }`, `{ and: [...] }`, `{ or: [...] }`).

| `Filter` member | What it does |
|---|---|
| `schema` | The zod schema of a filter. |
| `sortSchema` | The zod schema of a sort: `{ field, direction?: 'asc' \| 'desc' }[]`. |
| `parse(input)` | Parses, or throws `InvalidFilter` (code `invalid_filter`). |
| `parseSort(input)` | Parses, or throws `InvalidSort` (code `invalid_sort`). |
| `toCriteria(filter)` | Parses as `parse` does, and gives the `Criteria` a repository reads. |
| `toOrder(sort)` | Parses as `parseSort` does, and gives the `orderBy` a repository reads (`undefined` for no sort). |
| `fieldOf(name)` | The stored field behind a filter field. |

Types: `Filter`, `FilterField` (`{ field, value: z.ZodType, ops: Operator[] }`), `FilterInput`, `FilterNode`, `FilterEquals`, `FilterLimits`, `FilterIssue` (`{ path, message }`), `Sort<Sortable>`.

### Criteria

What repositories read: an object of fields, each a value (equals) or a `Condition`, plus `and` / `or`.

```ts
await tasks.find({
  name: { ieq: 'write docs' },
  or: [{ id: a }, { id: b }],
})
```

| Operator | Meaning |
|---|---|
| `eq`, `ne` | Equal, not equal. |
| `in` | One of a list. |
| `gt`, `gte`, `lt`, `lte` | Greater / less than. Never true for `null`. |
| `ieq` | Equal, ignoring ASCII case. |
| `icontains` | Holds it, ignoring ASCII case. |

| Export | Signature |
|---|---|
| `Criteria<Row>` | `{ [field]?: value \| Condition } & { and?: Criteria[], or?: Criteria[] }` |
| `Condition<V>` | `{ eq?, ne?, in?, gt?, gte?, lt?, lte?, ieq?, icontains? }` |
| `Operator` | `keyof Condition` |
| `CriteriaNode` | The tree form: `{ kind: 'all' \| 'any', of }` or `{ kind: 'field', field, condition }` |
| `allOf(a, b)` | Both criteria. |
| `criteriaTree(criteria?)` | Criteria as a `CriteriaNode`. |
| `matches(row, criteria?)` | Whether a row matches, in memory. |

## Pagination

See [Repositories, filters and pagination](/concepts/repositories/).

| Export | Signature | Meaning |
|---|---|---|
| `PageRequest` | `{ size: number, cursor?: string }` | What a page asks for. |
| `Page<T>` | `{ items: T[], nextCursor?: string, total?: number }` | One page. No `nextCursor` on the last. |
| `toPage(rows, { size, cursor, total? })` | `=> Page<T>` | Builds a page from `size + 1` rows. |
| `mapPage(page, fn)` | `=> Page<R>` | Maps the items; `undefined` results are dropped. |
| `allPages(read, size = 100)` | `=> Promise<T[]>` | Reads every page and joins the items. |
| `ToPageOptions<T>` | `{ size, cursor: (item) => string, total? }` | |

## Events

See [Events and subscriptions](/concepts/events/).

### `DomainEvent<Schema>`

The base of a class of event, to extend. The class says its name, `static readonly eventName`, and the schema of its payload, `static readonly schema`, which parses what it is made with and must give back what it takes (no transforms or defaults; brands only on strings and numbers).

```ts title="src/contexts/tasks/modules/task/events/task-completed.ts"
const TaskCompletedSchema = z.object({ id: TaskFields.shape.id })

export class Task_Completed extends DomainEvent<typeof TaskCompletedSchema> {

  static readonly eventName = 'task.completed'
  static readonly schema = TaskCompletedSchema

}
```

An instance has `name`, `payload` and `occurredAt` (from the clock).

:::caution
A payload is stored and parsed again when a job runs. A schema with `.transform()` or `.default()` would change it on the way, so `new DomainEventEmitter(bus, EventClass)` does not type-check with one, nor with a non-JSON payload, nor with a class whose `schema` is not the one it extends `DomainEvent` with.
:::

A payload that fails the schema throws `InvalidEvent`.

### `DomainEventEmitter<C>`

An event class bound to the bus of the context that publishes it. A module offers one per event, in its `events` field. `C` is the event class: `DomainEventEmitter<typeof Task_Completed>`.

```ts
readonly events = {
  created: new DomainEventEmitter(this.bus, Task_Created),
  completed: new DomainEventEmitter(this.bus, Task_Completed),
}
```

| Member | What it does |
|---|---|
| `name` | The event's name. |
| `subscribe(handler, subscription)` | Calls `handler(payload, meta)` for each event. Returns a function that unsubscribes. |

`Module.on` is the usual way to subscribe; see [Modules](#modules).

### `Subscription`

| Field | Meaning |
|---|---|
| `strategy: 'fire-and-forget'` | Runs in memory after the commit. Lost if the process stops. |
| `strategy: 'handler'` | A job in the outbox, the queue of jobs that lives in your database. Needs `queue`. |
| `strategy: 'broadcast'` | Runs in memory after the commit, once on every instance of the context: at once on the one that published, through its cluster on the others. At most once: an instance disconnected from the cluster then never runs it. |
| `missed()` | Of a broadcast subscription: called when its instance may have missed some events: as its cluster connects again, or when it hears a message it cannot read. |
| `queue` | `<module>.<use case>_on_<event name>` (type `HandlerQueue`). Another shape, or another event's name, throws. |
| `attempts` | Tries before the job is dead. Default `5`. |
| `when(payload)` | Only events it returns `true` for. |

### Types

| Export | Signature |
|---|---|
| `EventRecord<T>` | `{ id?, name, payload: T, occurredAt: string, actor?: string \| null }` |
| `PublishedEvent<T>` | `EventRecord<T> & { id: string, actor: string \| null }` |
| `DomainEventClass<T>` | `{ eventName: string, new(payload: T): EventRecord<T> }` |
| `EventMeta` | `{ id: string, name, occurredAt, actor: string \| null, signal?: AbortSignal }` |
| `Json` | Any JSON value. |
| `EventBus` | `EventPublisher & { subscribe(pattern, handler, subscription?) }`. A pattern is a name or `prefix.*`. |
| `EventPublisher` | `{ publish(event) }` |
| `EventHandler` | `(event: PublishedEvent, signal?: AbortSignal) => void \| Promise<void>` |
| `EventSource<T>` | Anything with `subscribe`, like an emitter. |
| `HandlerQueue` | `` `${string}.${string}_on_${string}` ``: a handler's queue. |
| `InvalidEvent` | Error: a payload does not pass its schema. |

## Errors

See [Errors](/concepts/errors/). How each kind maps to an HTTP status is in [HTTP API](/reference/http/).

### `KnownError<P>`

The base of every error a client may see.

| Member | Meaning |
|---|---|
| `kind` | The family: see [Kinds to extend](#kinds-to-extend). |
| `code` | Your stable code, e.g. `task.already_done`. |
| `message` | Human text. |
| `params` | Data for the client. Typed by `P` (`ErrorParams = Record<string, unknown>`). |

```ts title="src/contexts/tasks/modules/task/errors/already-done.ts"
export class AlreadyDone extends ConflictError {

  readonly code = 'task.already_done'

  constructor() {
    super('Already done')
  }

}
```

### Kinds to extend

| Class | `kind` |
|---|---|
| `ValidationError` | `validation` |
| `NotFoundError` | `not_found` |
| `ConflictError` | `conflict` |
| `ForbiddenError` | `forbidden` |
| `UnauthorizedError` | `unauthorized` |
| `ConcurrencyConflict` | `conflict`. Use cases retry on it. |

### Ready-made errors

| Class | `kind` | `code` | `params` |
|---|---|---|---|
| `StaleVersion` | `conflict` (concurrency) | `stale_version` | — |
| `DuplicateValue(fields?)` | `conflict` (concurrency) | `duplicate_value` | `{ fields }` |
| `ReferenceNotFound(resource, id)` | `validation` | `reference_not_found` | `{ resource, id }` |
| `TooManyRequests(limit, retryAfterMs)` | `too_many_requests` | `too_many_requests` | `{ limit, retryAfterSeconds }` |
| `NoActor` | `unauthorized` | `not_signed_in` | — |
| `UploadTooLarge(maxBytes)` | `too_large` | `upload_too_large` | `{ maxBytes }` |

The errors of the built-in value objects, of filters and of `TextWithNul` are `ValidationError`s too.

## Actor

See [Actor and scope](/concepts/actor-and-scope/).

| Export | Signature | Meaning |
|---|---|---|
| `Actor` | `{ userId: string }` | Who runs a use case. |
| `currentActor()` | `() => Actor` | The actor, or throws `NoActor`. |
| `findCurrentActor()` | `() => Actor \| undefined` | The actor, if any. |
| `runAsActor(actor, fn)` | `<T>(Actor, () => T) => T` | Runs `fn` as `actor`. |
| `NoActor` | `UnauthorizedError` | No one is signed in. |

## Scope

See [Actor and scope](/concepts/actor-and-scope/).

| Export | Signature | Meaning |
|---|---|---|
| `defineScope<T>(name)` | `=> Scope<T>` | A value that follows async calls, like the actor does. A flow deferred inside it runs inside it. Its name is the application's own: a second scope of one name throws. |
| `Scope<T>` | `{ run(value, fn), get(): T \| undefined }` | |

```ts
const workspace = defineScope<string>('workspace')
workspace.run('acme', () => tasks.find())
```

## Clock

| Export | Signature | Meaning |
|---|---|---|
| `Clock` | `{ now(): Date }` | |
| `now()` | `() => Date` | The time by the clock in scope, else the system's. |
| `systemClock` | `Clock` | The real time. |

Tests change the time with `TestClock`; see [Testing API](/reference/testing/).

## Files

See [Files](/concepts/files/).

A context's storage is `base.storage.private` (`PrivateFiles`) and `base.storage.public` (`PublicFiles`), each under a folder named after the context. Reading one that was not configured throws.

### `Files` (both kinds)

| Member | Signature | What it does |
|---|---|---|
| `put` | `(key, body: Blob \| Uint8Array \| string, { contentType }) => Promise<StoredFile>` | Stores a file. |
| `open` | `(key) => Promise<OpenFile \| null>` | The file with a `stream`. |
| `stat` | `(key) => Promise<StoredFile \| null>` | `{ size, contentType }`. |
| `delete` | `(key) => Promise<void>` | |
| `uploadUrl` | `(key, { expiresIn, contentType, size, maxBytes? }) => Promise<UploadAddress>` | A URL and headers a client uploads to. Throws `UploadTooLarge` past `maxBytes` (default 1 MiB). |
| `verifyUpload` | `(key, { contentType, maxBytes? }) => Promise<UploadRefusal \| null>` | Checks an upload: `'missing'`, `'too_large'`, `'wrong_type'` (by its first bytes), or `null` when fine. |
| `in` | `(prefix) => Files` | The same storage under a sub-folder. |

| Only on | Member | What it does |
|---|---|---|
| `PrivateFiles` | `signedUrl(key, { expiresIn, contentType, filename?, disposition? })` | A download URL that expires. `disposition` is `'attachment'` (default) or `'inline'`. |
| `PublicFiles` | `url(key)` | The file's public URL. |

Keys are names of letters, digits, `.`, `_` and `-`, joined by `/` (each up to 128 characters, 900 in all).

### Types and helpers

| Export | Meaning |
|---|---|
| `StorageOptions` | `{ private?: StorageAdapter, public?: PublicStorageAdapter }`: what `ContextBase` takes. |
| `ContextStorage` | `{ private: PrivateFiles, public: PublicFiles }` |
| `StorageAdapter` | What an adapter implements: `put`, `open`, `head`, `stat`, `delete`, `uploadUrl`, `signedUrl`. |
| `PublicStorageAdapter` | `StorageAdapter & { url(key) }` |
| `StoredFile`, `OpenFile`, `PutOptions`, `UploadAddress`, `UploadAddressOptions`, `UploadUrlOptions`, `DownloadUrlOptions`, `UploadRule`, `UploadRefusal` | The shapes used by `Files` and the adapters. |
| `DEFAULT_MAX_UPLOAD_BYTES` | `1048576` (1 MiB). |
| `assertStorageKey(key)` | Throws when `key` is not a valid key. |
| `mediaType(contentType)` | The type without parameters, lower case. |
| `matchesType(head, contentType)` | Whether the first bytes fit the type. `SNIFF_BYTES` (16) is how many it reads. |
| `contentDisposition(contentType, disposition?, filename?)` | A `Content-Disposition` header. Only images and PDF are shown `inline`. |
| `mayShowInline(contentType)` | Whether a type may be shown `inline`. |

## Email

See [Email](/concepts/email/). A context sends through `base.email`.

| Export | Signature | Meaning |
|---|---|---|
| `EmailSender` | `{ send(message: EmailMessage): Promise<void> }` | Sends emails. It rejects when one could not be handed over, so a worker's job tries again. |
| `EmailMessage` | `{ to: string \| string[], from?: EmailFrom, subject, text, html?, replyTo? }` | An email: its text always, its HTML for who shows it. |
| `EmailFrom` | `{ name?, address? }` | Who it is from: what is left out is the context's own. |

## Modules

See [Contexts and modules](/concepts/contexts-and-modules/).

### `Module`

The base class of a module: a name, its use cases, its workers and its tasks.

| Member | What it does |
|---|---|
| `constructor(name, base, deps?)` | Registers the module in its context. `name` is camelCase and does not start with `newt`. `base` is the context's base (`ModuleBase`: `{ useCaseRunner, bus }`). `deps` are the other modules it uses. |
| `name` | The module's name. |
| `useCaseRunner` | The runner its `@UseCase` methods use. |
| `bus` | `protected`. The bus of its context: `new DomainEventEmitter(this.bus, Task_Created)`. |
| `addWorker(worker, deps)` | Runs the worker's use case as a job when its event happens: an event of another module, never one of its own. Its context calls it when it opens, for each `Worker` the module holds in a field, with the deps the module was given. Returns a function that unsubscribes. |
| `addTask(task, schedules)` | Runs the task's use case as a job at its cron, with the context's `base.schedules`. Its context calls it when it opens, for each `Task` the module holds in a field. Returns a function that unsubscribes. |
| `flow(method, input, { key? })` | `protected`. A `FlowCall` of one of its `@Flow()` methods, for a save to `defer`. The key has no dots or spaces. |

Your module does not call them: it holds each worker and task in a field, which its context finds.

```ts title="src/contexts/tasks/modules/notification/notification.module.ts"
export class Notification_Module extends Module {

  readonly notifyAssigneeOnTaskCompleted = new Notification_NotifyAssignee_On_Task_Completed()
  readonly sendDigestTask = new Notification_SendDigest_Task()

  readonly events
  // ...
```

### `Worker<M, D>`

What a module runs on an event of another: one use case of its own. A class of the module's `workers/`, named after its file: `notification.notify-assignee.on.task.completed.ts` holds `Notification_NotifyAssignee_On_Task_Completed`. Its queue is named after it, `notification.notifyAssignee_on_task.completed`.

| Member | Default | Meaning |
|---|---|---|
| `event(deps)` | — | The event it runs on, from a module in `deps`. |
| `run(module, payload, meta)` | — | Calls one use case of `module` with what the event carries. |
| `attempts` | `5` | Tries before the job is dead. |
| `when(payload)` | — | Only events it returns `true` for. |

```ts title="src/contexts/tasks/modules/notification/workers/notification.notify-assignee.on.task.completed.ts"
export class Notification_NotifyAssignee_On_Task_Completed extends Worker<Notification_Module, Notification_Deps> {

  event(deps: Notification_Deps) {
    return deps.task.events.completed
  }

  run(notifications: Notification_Module, completed: Task_Completed['data']) {
    return notifications.notifyAssignee({ taskId: completed.id.value })
  }

}
```

### `Task<M>`

What a module runs at its times: one use case of its own, with no input. A class of the module's `tasks/`, named after its file: `notification.send-digest.ts` holds `Notification_SendDigest_Task`. Its schedule is named `notification.sendDigest`.

| Member | Meaning |
|---|---|
| `cron` | When it runs, a cron of five fields. |
| `run(module)` | Calls one use case of `module`. |

```ts title="src/contexts/tasks/modules/notification/tasks/notification.send-digest.ts"
export class Notification_SendDigest_Task extends Task<Notification_Module> {

  readonly cron = '0 8 * * 1'

  run(notifications: Notification_Module) {
    return notifications.sendDigest()
  }

}
```

### Flows

See [Flows](/concepts/flows/).

| Export | Signature | Meaning |
|---|---|---|
| `@Flow()` | method decorator | Makes a private method of a module, `(step: Step, input: Json) => Promise<void>`, the flow `<module>.<method>`. Code between its steps does the same each time it runs (lint `flow-steps`). |
| `Step` | `<T extends Json \| void>(name, fn: () => Promise<T>) => Promise<T>` | Runs `fn` once as the use case `<module>.<flow>.<name>`, and keeps what it gives: run again, it gives that back. |
| `FlowCall` | `{ flow, input, key, scopes }` | What `this.flow(…)` gives and `defer` takes: the flow, its input, its key, and the scopes it was asked in. |
| `Flows` | `{ register, guardsOf, defer, purge }` | Where a context keeps its flows and runs them. `ContextBase` makes them; you rarely use them. |

A flow's job is tried up to the worker's `attempts`; given up on, the flow is `failed` and the next one waiting on its key runs. An `AgentModule` defers flows on each turn answered by overriding `protected answered(turn): FlowCall[]`.

### References to other modules

| Export | Signature | Meaning |
|---|---|---|
| `References` | `{ [<name>Id]: DTO, [list]: References }` | What an entity references, as a plain type: `{ customerId: CustomerDTO, lines: { productId: ProductDTO } }`. |
| `Resolved<T, S>` | | A `T` with each referenced `<name>Id` replaced by the entity it names, `<name>`: `null` only where the id may be missing. |
| `Loads<S>` | `{ [<name>Id]: (ids) => Promise<DTO[]>, [list]: Loads }` | How the references `S` load: the other module's `find({ field: 'id', op: 'in', value: ids })`. |
| `LoadsOf<T>`, `LoadedBy<L>` | | The loads a `T` may be given, and the entities some loads give: the types `resolveReference` reads. |
| `resolveReference(items, loads)` | `=> Promise<Resolved<T, S>[]>` | Replaces each `<name>Id` of the items, and of the lists they hold, with the entity it names, loading each reference once for the whole list, 100 ids at a time. A `null` or absent id gives `null`; one that names nothing throws `ReferenceNotFound`. Repositories resolve their reads with it. |
| `referenced(entities, id, name)` | `=> T` | The entity of `entities` with that id, or `ReferenceNotFound` naming it: how a use case takes what its input references from what the other module's `find` gave. |

## Agents

An agent answers a conversation with the tools it is given. From `@newt-js/core`, except `AgentModule`, from `@newt-js/core/application`.

| Export | Signature | Meaning |
|---|---|---|
| `Agent` | `{ answer(conversation: AgentConversation): Promise<AgentReply> }` | Who converses, whoever is behind it. |
| `AgentConversation` | `{ guide, messages: AgentMessage[], tools: AgentTool[], signal? }` | All it is given to answer once: it remembers nothing else. |
| `AgentMessage` | `{ author: string \| null, text }` | One of what is said; the agent's own have no author. |
| `AgentReply` | `{ text, usage: AgentUsage \| null }` | What it answers, and what it took. |
| `AgentUsage` | `{ rounds, ms, inputTokens, cacheReadTokens, cacheWriteTokens, outputTokens }` | |
| `AgentTool` | `{ name, description, input: z.ZodObject, run(input) }` | What it may use as it answers. |
| `agentTool({ name, description, input, run })` | `=> AgentTool` | A tool that runs only with an input its schema parses. |
| `usedTool(tools, name, input)` | `=> Promise<UsedTool>` | Uses a tool by its name. A `KnownError` or a `ZodError` is told to the agent (`isError: true`); anything else throws. |
| `refusalOf(error)` | `=> Record<string, unknown> \| null` | What the agent is told of an error, or `null` for one of ours. |
| `NoAgent` | `Agent` | Fails whatever it is asked. |

### `AgentModule<Input, Output>`

A module whose turns newt keeps (in `newt_agent_turn`), queues by key and takes one at a time. It records the agent, each tool used and what it took.

| Member | What it does |
|---|---|
| `constructor(name, base, deps, { agent?, longest?, next? })` | protected. `agent`: the one of every turn. `longest` (default 1 hour): a turn at work longer is lost. `next`: `'answered'` (default) starts a key's next turn once one is answered; `'told'` waits for the module to call `start`. |
| `work(turn, agent)` | protected, abstract. What a turn does: returns `{ output }` or `{ failure }`. What it throws fails it as `agent`. |
| `ask(key, input)` | protected. A new turn for `key` (no dots or spaces), which waits for those before it. |
| `retry(id)`, `turn(id)`, `turnsOf(key, page)` | protected. Takes again a failed turn; reads one; reads a key's, newest first. |
| `agentOf(turn)` | protected. The agent of a turn: the module's own unless overridden. |
| `answered(turn)` | protected. The `FlowCall`s a turn answered defers in its save. None by default. |
| `start({ key })`, `take({ id })` | Its use cases, run by its own reactions. |
| `events` | `created`, `updated`, `started`, `finished`, named `<module>.turnCreated` and so on (`agentTurnEvents(name)`). |

A turn is an `AgentTurnDTO<Input, Output>`: `{ id, agent, key, state, input, output, failure, usage, calls, endedAt, createdAt, updatedAt }`, with `state` one of `'waiting'`, `'working'`, `'answered'`, `'failed'` (`AgentTurnState`). Its errors are `AgentTurnNotFound`, `AgentTurnAlreadyWorking` and `AgentTurnNotFailed`. `AgentTurn`, `AgentTurnSchema`, `AgentTurnEventSchema` and their types are exported too.

### Agent adapters

| Import from | Class | Create with |
|---|---|---|
| `@newt-js/core/agent/anthropic` | `AnthropicAgent` | `new AnthropicAgent({ model, apiKey?, baseURL?, maxTokens?, effort?, request?, rounds?, minutes?, client? })`. `apiKey` defaults to `ANTHROPIC_API_KEY`; `maxTokens` to 32 000, `rounds` to 50, `minutes` to 20. |
| `@newt-js/core/agent/claude-code` | `ClaudeCodeAgent` | `new ClaudeCodeAgent({ model?, effort?, command?, minutes?, usd? })`: Claude Code without a screen (`claude -p`), with this computer's sign-in. `minutes` defaults to 20, `usd` to 5. |
| `@newt-js/core/agent/scripted` | `ScriptedAgent` | `new ScriptedAgent().next(answer)`: answers as each `ScriptedAnswer` says, in order, and keeps the `conversations` it was given. For tests. |

## Observability

See [Logs and observability](/concepts/logs/).

| Export | Signature | Meaning |
|---|---|---|
| `Observability` | `{ useCase(call, run), warn(message, fields) }` | What sees every use case run. |
| `ObservedUseCase` | `{ name, module, context }` | The run being observed. |
| `UseCaseAttempt` | `{ retrying(error, attempt) }` | Told before each retry. |
| `noObservability` | `Observability` | Sees nothing. The default. |

## Contexts

See [Contexts and modules](/concepts/contexts-and-modules/). From `@newt-js/core/application`.

### `ContextBase`

What every module of a context shares.

| Option (`ContextBaseOptions`) | Default | Meaning |
|---|---|---|
| `name` | required | The context's name. No `:`. |
| `platform` | required | The `Platform`. |
| `database` | required | The context's `Database`. |
| `clock` | `systemClock` | |
| `worker` | see [Worker](#worker) | Worker options. |
| `writeRule` | `'error'` | See [Use cases](#use-cases). |
| `guardRule` | `'error'` | See [Use cases](#use-cases). |
| `conflictRetries` | `{ times: 3, duplicates: 1, backoffMs: 10 }` | |
| `storage` | — | `StorageOptions`. |
| `email` | — | `EmailSender`: what sends its [emails](/concepts/email/). Without one, sending throws. |
| `site` | `{ app: '/<name>', api: '/<name>/api' }`, at any host | `Site`: where it answers. Its router is at `site.api`, at `site.host`. See [Sites](/reference/http/#sites). |
| `apps` | `[]` | `ContextApp[]`: its apps, built elsewhere, each `{ path, app }`: `app` is the folder it was built into, or the address of its dev server; `path` is where under its site's app path, `/` for that path itself. Its pages are told where it is. See [Serving an app](/guides/app/). |
| `files` | `[]` | `ContextFiles[]`: its folders served as they are, each `{ path, folder }` under its site's app path; a path with no file is a 404. See [Files as they are](/guides/app/#files-as-they-are). |
| `routes` | — | `RouteOptions`: the options of all its routes (`cors`, `public`…). See [route options](/reference/http/#route-options). |

Members: `name`, `platform`, `clock`, `database`, `transactions`, `useCaseRunner`, `bus` (`ContextBus`), `worker`, `schedules`, `rateLimits`, `storage`, `email`, `site`, `apps`, `files`, `router`, `pages`, `close()`.

`router` is its `HttpRouter`: the base makes it at its site's API path and host, with its `routes` options, its database (which keeps the answers of idempotent routes) and its clock. Its modules register their routes on it, and its context gives it its guards.

#### `ContextBase.open`

`static async open(options: ContextBaseOpenOptions): Promise<ContextBase>` opens a context's data where `place` says, its database (running its migrations), its files and, if asked, what sends its emails, and makes its base with them. Its router serves the files when they are kept on disk. If its files or email cannot open, it closes the database it opened and throws. A context's `open` calls it:

```ts title="src/contexts/work/work.context.ts"
const site = siteOf('work')
const base = await ContextBase.open({
  name: 'work',
  platform,
  place,
  site,
  database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
  storage: localFiles(),
  email: smtpEmail(), // only if it sends emails
})
base.router.authenticateWith(authenticate)
const context = Work_Context.initialize(base)
return context
```

`ContextBaseOpenOptions` is every `ContextBaseOptions` but `database`, `storage` and `email` (so `clock`, `worker`, `writeRule`, `guardRule`, `conflictRetries`, `site`, `apps`, `files` and `routes` too), plus:

| Option | Type | Meaning |
|---|---|---|
| `database` | `{ adapter: DatabaseAdapter, migrations: string }` | Its engine (`sqlite()`, `postgres()`…) and the folder of its migrations. |
| `storage` | `FilesAdapter` | Where its files are kept (`localFiles()`, `s3Files()`…). |
| `email` | `EmailAdapter \| undefined` | What sends its emails (`smtpEmail()`), if it sends any. |
| `place` | `DataPlace` | `'configured'`, where `.env` says, or `'memory'`, lost on stop, as tests want. |

Tests make theirs with `new ContextBase`, through [`testContext`](/reference/testing/).

### `BoundedContext<B = ContextBase>`

The base class of `<Name>_Context`. The context builds its modules in a `static initialize` and holds each in a field: private, or public once it publishes it.

| Member | What it does |
|---|---|
| `constructor(name, base, modules?)` | protected. `modules` are its own, each under its name (`{ workspace, note }`); one of another context, or under another name, throws. |
| `name`, `base` | |
| `start()` | Starts the worker and the schedules. |
| `stopWorker(deadlineMs?)` | Stops them; running jobs get until `deadlineMs` (default 10 000). |
| `close()` | Closes the database. |
| `stop()` | `stopWorker()` then `close()`. |

`isBoundedContext(value)` tells whether a value is one.

### `ContextBus`

The context's `EventBus`. `publish(event)` puts a job in the outbox for each handler, in the same transaction, and runs fire-and-forget handlers after the commit. After the commit, too, it runs this instance's broadcast handlers, and tells every event to the other instances on the cluster's channel `newt:events:<context>`, those of one commit together, in messages of up to 256 KB, or one event alone if bigger, each with an id of the bus that told it; each other instance runs its broadcast handlers when it hears them, and a bus skips what it told itself. A message that cannot be sent is logged: only the other instances miss it. `close()` stops hearing them. `ContextBusParts` is its constructor's input.

## Where a context keeps its data

From `@newt-js/core/application`. A context's `open` hands its adapters to [`ContextBase.open`](#contextbaseopen), which opens them.

| Export | Signature | Meaning |
|---|---|---|
| `DataPlace` | `'configured' \| 'memory'` | Where the environment says, or in memory, lost on stop, as tests want. |
| `DatabaseAdapter` | `{ open(context, migrations, place) }` | How a context opens its database: `sqlite()`, `postgres()`, `mysql()`, `memoryDatabase()`. |
| `FilesAdapter` | `{ open(context, { router, place }) }` | How it opens its files: `localFiles()`, `s3Files()`, `memoryFiles()`. `FilesRouter` is what it needs of the router. |
| `EmailAdapter` | `{ open(context, { place }) }` | How it opens what sends its emails: `smtpEmail()`, `memoryEmail()`. |

```ts title="src/contexts/work/work.context.ts"
const base = await ContextBase.open({
  name: 'work',
  platform,
  place,
  site,
  database: { adapter: sqlite(), migrations: MIGRATIONS_FOLDER },
  storage: localFiles(),
})
```

## Database and outbox

See [Database and migrations](/concepts/database/) and [Jobs and workers](/concepts/jobs-and-workers/). From `@newt-js/core/application`.

| Export | Members / shape |
|---|---|
| `Database` | `Transactions & { outbox, inTransaction, afterCommit(fn), records(name), close() }` |
| `Outbox` | `add`, `claim`, `renew`, `close`, `retry(id, now)`, `seen`, `purge`, `list(query?)`, `get(id)`, `waiting()`, `depth(now)`, `queues()` |
| `Job` | `{ id, queue, event, status: 'pending' \| 'running' \| 'done' \| 'dead', attempts, runAfter, lockedBy, lockedUntil, lastError, createdAt, updatedAt }` |
| `JobQuery` | `{ status?, after?, limit? }` |
| `JobClosing` | `{ status: 'pending' \| 'done' \| 'dead', lastError, runAfter?, giveBack? }` |
| `JobQueueRegistration` | `{ name, event, attempts }` |
| `QueueDepth` | `{ queue, ready, retrying, running, dead, oldestDueAt }` |

## Platform and logs

See [Logs and observability](/concepts/logs/). From `@newt-js/core/application`.

### `Platform`

What every context of a process shares.

```ts title="src/index.ts"
const platform = new Platform()
```

| Option (`PlatformOptions`) | Default | Meaning |
|---|---|---|
| `cluster` | `new MemoryCluster()` | A `Cluster`. |
| `logger` | `new ConsoleLogger()` | Where log lines go. |
| `observability` | `noObservability` | |

Members: `cluster`, `logger`, `observability`, `useLogger(logger)`, `useObservability(observability)`.

### Logs

| Export | Signature | Meaning |
|---|---|---|
| `log` | `{ debug, info, warn, error }(message, fields?)` | Writes a line to the logger of the platform in scope. |
| `setLogger(logger)` | `(Logger) => void` | The logger for lines written outside any platform. |
| `Logger` | `{ write(line: LogLine): void }` | |
| `LogLine` | `{ at, level, message, fields, context: string \| null }` | |
| `LogLevel` | `'debug' \| 'info' \| 'warn' \| 'error'` | |
| `LogFields` | `Record<string, unknown>` | |
| `ConsoleLogger` | `new ConsoleLogger({ debug? })` | Writes to the console; skips `debug` unless `debug: true`. |

## Cluster

See [Running several instances](/guides/scaling/).

`Cluster` is what instances of one app share: rate-limit counters, the signal that new jobs wait, and the events broadcast subscriptions hear. A message is UTF-8 text, `''` when none is given. Each listener of a channel hears it at most once, as it was sent; a listener whose instance is disconnected, or not yet subscribed, when it is published never hears it. `missed` is called when a listener may have missed some: `ValkeyCluster` calls it once it subscribes again after its connection dropped, `MemoryCluster` never. Valkey keeps keys apart by database but shares channels across them: `ValkeyCluster` begins its channels with its URL's database number, unless it is 0, so apps on different databases of one Valkey never hear each other.

| Member | Signature |
|---|---|
| `count` | `(key) => Promise<number>` |
| `increment` | `(key, by, ttlMs) => Promise<number>` |
| `forget` | `(key) => Promise<void>` |
| `publish` | `(channel, message?) => Promise<void>` |
| `subscribe` | `(channel, listener: (message) => void, missed?: () => void) => () => void` |

## Runtime

From `@newt-js/core/application`.

### Schedules

See [Scheduled tasks](/concepts/schedules/). `base.schedules` is the context's `Schedules`.

| Member | Signature | What it does |
|---|---|---|
| `define` | `(name, cron) => DomainEventEmitter<ScheduleTick>` | A schedule named `<module>.<name>`. The context's `Module.addTask` calls it, for each task a module holds. |
| `start()`, `stop()` | | `BoundedContext` calls them. |
| `tick()` | `=> Promise<void>` | Looks once for what is due. |

```ts
readonly remindOverdueTask = new Task_RemindOverdue_Task() // defines task.remindOverdue when the context opens
```

A cron has five fields: minute, hour, day of month, month, day of week (0–7, both 0 and 7 are Sunday). `ScheduleTick` is `{ dueAt: string }`.

### Worker

See [Jobs and workers](/concepts/jobs-and-workers/). `base.worker` is the context's `Worker`.

| Option (`WorkerOptions`) | Default | Meaning |
|---|---|---|
| `concurrency` | `10` | Jobs run at once. |
| `pollMs` | `5000` | How often it looks for jobs. |
| `leaseMs` | `60000` | How long a claimed job is held before another instance may take it. |
| `backoffMs` | `10000` | Wait before the first retry; doubles each time. |
| `maxBackoffMs` | `900000` (15 min) | Longest wait between retries. |
| `keepDoneMs` | `604800000` (7 days) | How long finished jobs are kept. |
| `seenEveryMs` | `60000` | How often it records the queues it serves. |
| `orphansCheckEveryMs` | `seenEveryMs` | How often it warns about queues no one serves. |

`WorkerOptionsGiven` is the same with every field optional.

| Member | What it does |
|---|---|
| `register(queue, pattern, handler, attempts = 5, when?)` | Serves a queue. `Module.on` calls it. |
| `registerFlow(name, flow, attempts = 5)` | Serves the jobs of a flow, `<module>.<flow>`. The context's flows call it. |
| `enqueue(event)` | Adds a job per matching queue. Returns the queues. |
| `start()`, `stop(deadlineMs = 10000)`, `wake()`, `idle()` | |
| `runAsWorker(fn)` | Runs `fn` as the worker does. |
| `onFlow(listener)` | Tells each `JobFlow` (`{ queue, kind: 'delivered' \| 'redelivered' \| 'dead', waitMs }`). |
| `state()` | `QueueState[]`: `{ queue, ready, retrying, running, dead, oldestDueAt, lastSeenAt, orphan }`. |
| `dead(after, limit)` | A `Page<DeadJob>`: `{ id, queue, event, attempts, lastError, createdAt, diedAt }`. |

`ABORTED_GRACE_MS` (1000) is how long a job whose signal aborted has to end.

### Rate limits

`base.rateLimits` is the context's `RateLimits`. The HTTP router uses them too; see [HTTP API](/reference/http/).

```ts
const creates = base.rateLimits.define('task.create', {
  limit: 30,
  windowMs: 60_000,
})
await creates.take(currentActor().userId)
```

| Export | Members |
|---|---|
| `RateLimits` | `define(name, rule)`: name is `<module>.<name>`, once each. `counter`. |
| `RateLimit` | `name`, `rule`, `take(key)` (throws `TooManyRequests` when over), `forget(key)` |
| `RateLimitRule` | `{ limit: number, windowMs: number }`, both whole numbers from 1. |
| `RateLimitTake` | `{ allowed, limit, remaining, retryAfterMs }` |

## Description

`describeApplication(contexts)` (contexts or their `ContextBase`s) returns an `ApplicationDescription`: every context, module, use case, event, schedule, dependency and subscription. Tools read it.

| Type | Shape |
|---|---|
| `ApplicationDescription` | `{ version: 3, contexts: ContextDescription[] }` |
| `ContextDescription` | `{ name, uses, modules, subscriptions }` |
| `ModuleDescription` | `{ id, context, name, className, useCases, events, deps }` |
| `UseCaseDescription` | `{ id, name, retryOnConflict }` |
| `EventDescription` | `{ id, name, schedule: { cron } \| null }` |
| `ModuleDependency` | `{ name, kind: 'module', target }`, `{ name, kind: 'context', target }`, `{ name, kind: 'events', target: string \| null, events }` or `{ name, kind: 'port', target: null }` |
| `SubscriptionDescription` | `{ event, strategy, queue, handler, attempts, filtered }` |

## Adapters

Each adapter has its own entry point, so an app only loads what it uses.

### Databases

| Import from | Adapter (for `ContextBase.open`) | Class | Open with |
|---|---|---|---|
| `@newt-js/core/database/sqlite` | `sqlite()`: the file in `<CONTEXT>_DATABASE`, else `data/databases/<context>/<context>.sqlite` | `SqliteDatabase` | `await SqliteDatabase.open({ path, migrations?, waitTimeoutMs? })` |
| `@newt-js/core/database/postgres` | `postgres()`: the server in `<CONTEXT>_DATABASE_URL` | `PostgresDatabase` | `await PostgresDatabase.open({ url, migrations?, connections?, waitTimeoutMs? })` |
| `@newt-js/core/database/mysql` | `mysql()`: the server in `<CONTEXT>_DATABASE_URL` | `MysqlDatabase` | `await MysqlDatabase.open({ url, migrations?, connections?, waitTimeoutMs? })` |
| `@newt-js/core/database/memory` | `memoryDatabase()` | `MemoryDatabase` | `new MemoryDatabase()` |

`<CONTEXT>` is the context's name in capitals, `-` as `_`. With the place `'memory'`, every adapter opens a database in memory.

| Option | Default | Meaning |
|---|---|---|
| `path` (SQLite) | required | The file. `':memory:'` uses a temporary file, removed on `close()`. |
| `url` (Postgres, MySQL) | required | The connection URL. |
| `migrations` | — | The folder with your migrations. |
| `connections` | `10` | Pool size. |
| `waitTimeoutMs` | `30000` | How long a transaction or a guard waits for its turn. |

`open()` connects, applies pending migrations (newt's own, then yours) and checks the database stores text as it must. `connect()` only connects. The SQL databases also have `migrations` (`up()`, `down()`, `status()` → `{ applied, pending, changed }`) and `query(sql, params?)`. These entry points also export `Migrations`, `MigrationStatus`, `TransactionConflict` (a `ConcurrencyConflict`, code `transaction_conflict`), and `SqliteDatabaseOptions` or `SqlServerDatabaseOptions`.

The memory entry point also exports `MemoryOutbox`, `MemoryRecords`, `MemoryTransactions` and its `Staged` type.

### Files

| Import from | Adapter (for `ContextBase.open`) | Classes | Open with |
|---|---|---|---|
| `@newt-js/core/files/local` | `localFiles()`: the folder in `<CONTEXT>_FILES`, else `data/files/<context>`, signed with `FILES_SECRET` | `LocalStorage`, `LocalPublicStorage` | `await LocalStorage.open({ folder, baseUrl, secret, clock? })` |
| `@newt-js/core/files/s3` | `s3Files()`: the bucket in `<CONTEXT>_S3_BUCKET`, with `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` (default `us-east-1`) and `S3_ENDPOINT` | `S3Storage`, `S3PublicStorage` | `await S3Storage.open({ bucket, accessKeyId, secretAccessKey, sessionToken?, region?, endpoint?, virtualHostedStyle? })` |
| `@newt-js/core/files/memory` | `memoryFiles()` | `MemoryStorage`, `MemoryPublicStorage` | `new MemoryStorage()` |
| `@newt-js/core/email/smtp` | `smtpEmail()`: the server in `SMTP_URL`, from `<CONTEXT>_EMAIL_FROM` or `EMAIL_FROM`; to the console in development while `SMTP_URL` is empty | `SmtpEmailSender` | `new SmtpEmailSender({ url, from, timeoutMs? })` |
| `@newt-js/core/email/memory` | `memoryEmail()` | `MemoryEmail` | `new MemoryEmail()` |

The adapters give only private files. With the place `'memory'`, each keeps its files or emails in memory. `ConsoleEmail`, from `@newt-js/core/application`, writes emails to the log instead of sending them.

| Option | Meaning |
|---|---|
| `folder` (local) | Where files are kept. |
| `baseUrl` (local) | The URL its `handler` is served at. |
| `secret` (local) | Signs URLs. 32 characters or more. |
| `clock` (local) | For URL expiry. Default `systemClock`. |
| `bucket`, `accessKeyId`, `secretAccessKey`, `sessionToken`, `region`, `endpoint`, `virtualHostedStyle` (S3) | The bucket and its credentials. `open()` checks the bucket can be reached. |
| `publicUrl` (`S3PublicStorage` only) | The base URL of public files. |

`LocalStorage` serves its own signed URLs: route `GET` and `PUT` under `baseUrl` to `storage.handler(request)`. `localFiles()` does it on the context's router, at `/files`. `LocalPublicStorage` also serves unsigned `GET`s. `LocalStorageOptions`, `S3StorageOptions`, `S3PublicStorageOptions` and `SmtpEmailOptions` are exported.

:::danger
Anyone with the local `secret` can sign URLs to read and write any private file. Keep it out of the repository and use a long random value.
:::

### Cluster

| Import from | Class | Create with |
|---|---|---|
| `@newt-js/core/cluster/memory` | `MemoryCluster` | `new MemoryCluster()`, for one instance. |
| `@newt-js/core/cluster/valkey` | `ValkeyCluster` | `new ValkeyCluster(url?, options?)`, with Bun's `RedisOptions`. Has `close()`. |
