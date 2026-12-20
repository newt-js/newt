---
title: Schemas and DTOs
description: The zod schemas that say what a module's data is, the DTOs made from them, and the filters clients read with.
sidebar:
  order: 5
---

A schema is a [zod](https://zod.dev) description of your data: its fields and their rules. A DTO is the plain object a use case takes or returns, and its type comes from a schema.

Writing the rules once, in the entity's fields, means the entity, the use cases, the endpoints and the client all agree on what a task is.

## Two files: fields and contract

Each module keeps its schemas in two files:

| File | Holds | Who imports it |
|---|---|---|
| `<module>.fields.ts` | The core: what the entity is, `<Type>Fields`. | The entity and its events. |
| `<module>.contract.ts` | The boundary: what crosses the module, its DTO, the input of each use case, its filter and sort. | The module, its endpoints, the repository and `index.ts`. |

The fields say what a task is:

```ts title="src/contexts/tasks/modules/task/task.fields.ts"
import { z } from 'zod'
import { TaskId } from './attributes/task-id'

export const TaskFields = z.object({
  id: TaskId.schema(),
  name: z.string().trim().min(1).max(100),
  createdAt: z.string(),
  updatedAt: z.string(),
})
```

The contract says what crosses the module. In this order, a blank line between groups, each schema with its type on the next line:

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
import { defineFilter, type DTO } from '@newt-js/core'
import { z } from 'zod'
import { TaskId } from './attributes/task-id'
import { TaskFields } from './task.fields'

export type TaskDTO = DTO<typeof TaskFields>

export const TaskCreateInput = z.object({
  name: TaskFields.shape.name,
})
export type TaskCreateInput = z.input<typeof TaskCreateInput>

export const TaskCompleteTaskInput = z.object({
  id: TaskFields.shape.id,
})
export type TaskCompleteTaskInput = z.input<typeof TaskCompleteTaskInput>

export const TaskFilter = defineFilter({
  id: { field: 'id', value: TaskId.schema(), ops: ['eq', 'in'] },
  name: { field: 'name', value: z.string(), ops: ['eq', 'ieq', 'icontains'] },
}, { sort: ['name', 'createdAt'] })
export type TaskFilter = z.input<typeof TaskFilter.schema>

export type TaskSort = z.input<typeof TaskFilter.sortSchema>
```

The names say what each one is:

| Name | What it is |
|---|---|
| `<Type>Fields` | The entity's fields, in `.fields.ts`. |
| `<Type>DTO` | The entity as it crosses the module. |
| `<Type><UseCase>Input` | A use case's input: the schema and its type share the name. |
| `<Type><UseCase>Output` | A use case's result, written by hand, when it is not the entity's DTO. |
| `<Type>Filter` | The filter, and the type of what clients send to it. |
| `<Type>Sort` | The type of a sort. |

The lint rule `contract-imports` keeps both files clean. The fields and the contract import only `zod`, `@newt-js/core` (its root), the module's own `attributes/`, and other modules' DTO types, from their folder: `import type { ProjectDTO } from '../project'`. The contract also imports its own fields. Never the entity, the repository or the module, nor another module's schema as a value: a field that holds another module's id takes a value object of its own module (see [Value objects](/concepts/value-objects/)).

This is how everything comes from `TaskFields` and the id's value object:

```mermaid
flowchart TD
  V["TaskId.schema()"] --> S[TaskFields]
  V --> F[TaskFilter]
  S -->|shape.name| C[TaskCreateInput]
  S -->|shape.id| K[TaskCompleteTaskInput]
  S -->|DTO| D[TaskDTO]
  S -->|checks its data| E[Task entity]
  S -->|payload| EV[Events]
```

## The entity's fields

`TaskFields` describes a task as it is kept and returned. The [entity](/concepts/entities/) checks its data with it on every change, its [events](/concepts/events/) use it as their payload's schema, and `toDTO()` returns its fields.

It always names `id`, `createdAt` and `updatedAt`. Each field matches a column of the module's table: `createdAt` in the fields is `created_at` in SQL.

:::caution
Adding a field to `TaskFields` does not add the column. Write a migration for it too (see [Database and migrations](/concepts/database/)).
:::

## Inputs

A use case's input is written field by field from the entity's fields, so the rules stay in one place:

```ts
export const TaskCreateInput = z.object({
  name: TaskFields.shape.name,
})
export const TaskCompleteTaskInput = z.object({
  id: TaskFields.shape.id,
})
```

The use case parses its input with it before anything else:

```ts
const { id } = TaskCompleteTaskInput.parse(input)
```

If the input does not pass, zod throws a `ZodError`, and HTTP answers `400` with the code `validation` and the list of issues (see [Errors](/concepts/errors/)).

The lint rule `use-case-params` checks that every parameter typed with an input (`z.input<typeof XInput>`) is parsed with that schema.

## DTO types: z.input and DTO

A schema has two types: what it takes, and what it gives back as JSON. They differ when the schema fills in defaults, and where it holds value objects: parsing makes a `TaskId` of the id, and the DTO holds its value.

| Type | Is | Use it for |
|---|---|---|
| `z.input<typeof S>` | What a caller may send, before parsing. | A use case's parameters. |
| `DTO<typeof S>` | What parsing gives back, as JSON: each value object, its value. | What a use case returns. |

With `priority: z.string().default('normal')`, the input type has `priority?: string` and the output type has `priority: string`. A caller may leave it out; the use case always gets it.

That is why the generated code types `TaskCreateInput` with `z.input` and `TaskDTO` with `DTO`. The entity holds what parsing gives back, value objects and all; its `toDTO()` returns the `DTO`.

An entity that references others shows them in its DTO: `Resolved<DTO<typeof OrderFields>, OrderReferences>` puts `customer` in place of `customerId`. See [Entities](/concepts/entities/#references-to-other-modules).

## Filters

A filter says how clients may read a module: by which fields, with which operators, sorted by what. Anything else is refused.

```ts
defineFilter(fields, limits?)
```

Each entry of `fields` is a name clients use, with:

| Key | What it is |
|---|---|
| `field` | The entity's field it reads, as `'projectId'`. |
| `value` | The zod schema of a value, as `TaskId.schema()`. |
| `ops` | The operators allowed on it. |

The name and the field can differ: `project: { field: 'projectId', value: ProjectId.schema(), ops: ['eq'] }`.

### Operators

| Operator | Matches when the value is |
|---|---|
| `eq` | equal to it |
| `ne` | not equal to it |
| `in` | one of a list (at most 100 values) |
| `gt` / `gte` | greater than / greater than or equal to it |
| `lt` / `lte` | less than / less than or equal to it |
| `ieq` | equal to it, ignoring the case of the letters A to Z |
| `icontains` | text that holds it, ignoring the case of the letters A to Z; `%` and `_` are themselves |

### Limits

| Option | Default | What it is |
|---|---|---|
| `sort` | none | The fields a list may be sorted by. |
| `maxDepth` | `3` | How deep `and` and `or` groups may nest. |
| `maxConditions` | `20` | How many conditions one filter may hold. |

### What clients send

A filter takes two shapes. The short one, for equality, lists values by name. Only fields with `eq` may appear:

```json
{ "name": "Write the docs" }
```

The full one is a tree of conditions, grouped with `and` and `or`. Each group holds at least one item:

```json
{
  "or": [
    { "field": "name", "op": "ieq", "value": "write the docs" },
    { "field": "id", "op": "in", "value": ["0190f5c2-...", "0190f5c3-..."] }
  ]
}
```

A sort is a list of at most three fields, each with an optional direction:

```json
[{ "field": "createdAt", "direction": "desc" }, { "field": "name" }]
```

### What a filter gives you

| Member | What it does |
|---|---|
| `schema` | The zod schema of a filter. |
| `sortSchema` | The zod schema of a sort. |
| `parse(input)` | Checks a filter, or throws `InvalidFilter`. |
| `parseSort(input)` | Checks a sort, or throws `InvalidSort`. |
| `toCriteria<Row>(filter)` | Checks a filter, as `parse`, and turns it into repository criteria. |
| `toOrder<Row>(sort)` | Checks a sort, as `parseSort`, and turns it into the repository's `orderBy`. |
| `fieldOf(name)` | The entity's field behind a name. |

The generated use cases call `TaskFilter.toCriteria(criteria)` and `TaskFilter.toOrder(sort)`. A filter that does not pass throws `InvalidFilter` (`400`, code `invalid_filter`, with the issues in `params`), and a sort `InvalidSort` (`400`, code `invalid_sort`). See [Repositories](/concepts/repositories/#criteria) for what the criteria do.

:::tip
List only the fields and operators clients need. A filter is also a limit on which queries your database has to answer.
:::

## With the CLI

No command writes a schema alone. `newt add module` writes both files: the fields, and the contract with the DTO, the create input, the filter and the sort. `newt add use-case` adds its input, field by field, and its type to the contract, before the filter. See [`newt add module`](/reference/cli/add-module/) and [`newt add use-case`](/reference/cli/add-use-case/).
