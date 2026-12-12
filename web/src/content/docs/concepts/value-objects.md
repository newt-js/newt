---
title: Value objects
description: Values with rules, such as an id or an email, checked once where they are made.
sidebar:
  order: 4
---

A value object is a value with rules, such as a task's id, an email or a priority. It is a class: its rules say what it holds, it checks them when it is made, and its methods hold the logic of that value.

A function that takes a `TaskId` cannot get a project's id or a random string by mistake. TypeScript refuses it, and the value was already checked where it was made.

## A value object

```ts title="src/contexts/tasks/modules/task/attributes/priority.ts"
import { Text }            from '@newt-js/core'
import { z }               from 'zod'
// --------------------------------------------------------
import { InvalidPriority } from '../errors/invalid-priority'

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

```ts
const priority = new Priority(' A-1 ')   // checks it
priority.value                           // 'A-1'
priority.isUrgent()                      // true
priority.equals(new Priority('A-1'))     // true
new Priority('  ')                       // throws InvalidPriority
```

- `new Priority(text)` checks the text with `rules`, and throws what `invalid` returns for anything else.
- `priority.value` is the string, as `rules` made it (trimmed here).
- `priority.equals(other)` compares two: the same value, of the same class. Never `===`: two objects of the same value are not the same object.
- `declare private readonly isPriority: true` makes it a type of its own: a `Priority` is no other text to the compiler, even one with the same rules.

Its logic lives in the class, as methods: write `priority.isUrgent()`, not a function somewhere else that takes the string.

## Inheritance

A value object is all its parent is. Extend the one closest to what it holds, then narrow its rules or add your own methods:

| Extend | It holds | It brings |
|---|---|---|
| `ValueObject` | A string, a number or a boolean. | `value`, `equals()` |
| `Text` | A string. | `length`, `isEmpty()` |
| `Uuid` | A UUID v7. | `generate()` |
| `Email`, `Key`, `SearchText`, `SecretToken` | See [Built-in value objects](#built-in-value-objects). | |
| `Day` | A day, `2026-12-31`. | `today()`, `isBefore()`, `isAfter()`, `addDays()`, `toDate()` |
| `Instant` | A moment in ISO 8601, in UTC. | `now()`, `isBefore()`, `isAfter()`, `toDate()` |

```ts title="src/contexts/tasks/modules/task/attributes/due-date.ts"
import { Day } from '@newt-js/core'

export class DueDate extends Day {

  declare private readonly isDueDate: true

  isOverdue(): boolean {
    return this.isBefore(Day.today())
  }

}
```

`DueDate.today()` is a `DueDate`, and so is `dueDate.addDays(7)`: what makes one makes it of the class it is called on. A subclass that sets no `rules` or `invalid` keeps its parent's.

## Using one in a schema

Put its `schema()` in the module's fields. The field then has the value object's rules:

```ts title="src/contexts/tasks/modules/task/task.fields.ts"
export const TaskFields = z.object({
  id: TaskId.schema(),
  name: z.string().trim().min(1).max(100),
  priority: Priority.schema(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
```

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
export type TaskDTO = DTO<typeof TaskFields>
```

The entity holds the objects: `this.data.priority` is a `Priority`, so the entity calls `this.data.priority.isUrgent()`. Its row, its `toDTO()` and its events' `payload` are JSON and hold the value: `TaskDTO['priority']` is the string, as `DTO<typeof TaskFields>` says. A worker is given the objects again (`Task_Completed['data']`).

Inside a schema, a bad value fails like any other zod check: HTTP answers `400` with the code `validation`. Only `new Priority(text)` throws your own error.

:::caution
A new field in the fields needs its column too. Write a migration for it (see [Database and migrations](/concepts/database/)).
:::

## ValueObject

Every value object extends `ValueObject`, through `Text`, `Day` or another one.

| Static | What it is |
|---|---|
| `rules` | The zod schema of what it holds. A subclass narrows its parent's: `static override readonly rules = …`. |
| `invalid(value)` | The error it throws for what `rules` refuses. `InvalidValue` (code `invalid_value`) by default. |
| `schema()` | The field of a schema that holds one: the object in an entity, the value in a row, a DTO or an event. |

| Member | What it does |
|---|---|
| `value` | The value, as `rules` made it. |
| `equals(other)` | Whether `other` is the same value, of the same class. |
| `toJSON()`, `toString()` | The value, so `JSON.stringify` and a template string give it. |

`plain(value)` turns each value object in a value, at any depth, into its value.

:::tip
Make the error a `ValidationError` (`newt add value-object` does). A bad value from a client then becomes a `400` with your error's code, not a `500`.
:::

## Ids: Uuid

Every module gets an id class of its own:

```ts title="src/contexts/tasks/modules/task/attributes/task-id.ts"
import { Uuid } from '@newt-js/core'

export class TaskId extends Uuid {

  declare private readonly isTaskId: true

}
```

- `TaskId.generate()` returns a new UUID v7, a `TaskId`.
- `new TaskId(text)` refuses anything that is not a UUID v7, with `InvalidUuid` (code `invalid_uuid`).

Routes give the use case the path's text as it came; its schema checks it:

```ts title="src/contexts/tasks/modules/task/task.routes.ts"
router.post('/tasks/:id/complete-task', async request => {
  return Response.json(await tasks.completeTask({ id: request.params.id }))
})
```

A repository's `find({ id: taskId })` takes the value object as it is.

:::note
A module that keeps another module's id, such as a task's `projectId`, declares a class of its own for it, `attributes/project-id.ts` with `class ProjectId extends Uuid`. The lint rule `module-imports` lets it import of the other module only what its `index.ts` offers, and that never holds its value objects or its schemas. It is not `project`'s class, so hand `project` its value: `this.deps.project.get(projectId.value)`.
:::

## Built-in value objects

`@newt-js/core` ships these. Use them as they are, or extend them.

| Value object | What it is for | Error and code |
|---|---|---|
| `Text` | A string, to extend with your own rules. | `InvalidValue`, `invalid_value` |
| `Uuid` | An id. Each module's id extends it. | `InvalidUuid`, `invalid_uuid` |
| `Email` | An email address. | `InvalidEmail`, `invalid_email` |
| `Key` | A short name made by a program. | `InvalidKey`, `invalid_key` |
| `SearchText` | The text a user types in a search box. | `InvalidSearchText`, `invalid_search_text` |
| `SecretToken` | A random secret, as a sign-in token. | `InvalidSecretToken`, `invalid_secret_token` |
| `Day` | A day of the calendar. | `InvalidValue`, `invalid_value` |
| `Instant` | A moment. | `InvalidValue`, `invalid_value` |

Their rules:

- **`Email`** trims the text, lowers its case, and checks it is an email of at most 254 characters. `email.domain` is what comes after its `@`.
- **`Key`** takes 1 to 200 letters, digits, `.`, `_`, `:` or `-`. A subclass narrows it to your own pattern: `class Slug extends Key { static override readonly rules = z.string().regex(/^[a-z0-9-]+$/) }`.
- **`SearchText`** trims the text and takes at most 100 characters. An empty text is valid. Use it as the `text` of a `search(text, page)` use case.
- **`SecretToken`** is 43 characters of base64url. `SecretToken.generate()` makes one from 32 random bytes, and `token.hash()` returns its SHA-256 in hex.
- **`Day`** is a date, `2026-12-31`; **`Instant`** a date and time in ISO 8601, `2026-12-31T23:59:59.000Z`.

:::danger
Store `token.hash()`, never the token itself. Whoever reads your database could otherwise use every token in it.
:::

## With the CLI

```sh
newt add value-object tasks/task priority
```

It writes `attributes/priority.ts`, its error `errors/invalid-priority.ts` (a `ValidationError` with the code `task.invalid_priority`) and a test. Edit its `rules` to say what a priority is, and add its logic as methods. See [`newt add value-object`](/reference/cli/add-value-object/).
