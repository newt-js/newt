---
title: Use cases
description: The methods of a module that do what your app does, and what newt does around each one.
sidebar:
  order: 2
---

A use case is one thing your app does, such as creating a task or completing it. In code, it is a method of a module marked with `@UseCase()`.

Endpoints, workers, scheduled tasks and tests all call use cases. newt runs every call the same way, so retries, rules and traces work everywhere.

## A use case

`newt add use-case tasks/task complete-task` writes a method that reads the task and saves it. It changes nothing yet: the change is the line you add, here `task.complete()` (its code is in [Entities](/concepts/entities/#changing-it)).

```ts title="src/contexts/tasks/modules/task/task.module.ts"
@UseCase()
async completeTask(input: TaskCompleteTaskInput): Promise<TaskDTO> {
  const { id } = TaskCompleteTaskInput.parse(input)
  const [task] = await this.repository.find({ id }, { limit: 1 })
  if (!task) {
    throw new TaskNotFound()
  }
  task.complete()
  await this.repository.persist(task)
  return task.toDTO()
}
```

It reads one task by its id. One that acts by another field (every task of a project) takes that field in its input, reads them with `find`, and saves them with one `persist([…])`.

:::caution
Until you add the change, the generated use case saves nothing and emits no event. Saving an entity that did not change writes nothing.
:::

The shape is always the same:

1. Check the input with its schema.
2. Read the entity through the repository.
3. Change it through its own methods.
4. Save it with `persist`.
5. Return a DTO, a plain object (see [Schemas and DTOs](/concepts/schemas-and-dtos/)).

## What happens on a call

This is what happens when an endpoint, a worker or a test calls `completeTask`:

```mermaid
sequenceDiagram
  participant C as Caller
  participant U as @UseCase
  participant M as completeTask
  participant R as Repository
  participant D as Database
  C->>U: completeTask({ id })
  U->>M: run your method
  M->>R: find({ id })
  R->>D: read the row
  M->>M: task.complete()
  M->>R: persist(task)
  R->>D: begin transaction
  R->>D: update row if version matches
  R->>D: queue a job per subscription
  R->>D: commit
  alt someone saved the row first
    R-->>U: StaleVersion
    U->>M: wait, run it again
  else saved
    M-->>U: TaskDTO
  end
  U-->>C: TaskDTO
```

## What `@UseCase` does around your method

| What | How |
|---|---|
| Names it | `<module>.<method>`, as `task.completeTask`, and registers it, so `describeApplication` lists it. |
| Uses the context's clock | Every "now" inside it comes from the context's clock, which tests can move. |
| Observes it | Each run goes to the platform's observability: its trace, its time, its retries. See [Logs and observability](/concepts/logs/). |
| Retries it on a conflict | When two saves collide, it runs your method again. See [Retries on a conflict](#retries-on-a-conflict). |
| Checks the write rule | A use case saves only its own module. See [The write rule](#the-write-rule). |

`@UseCase` does **not** open a transaction. Each `persist` is one transaction, and the events the entity tracked are stored in that same transaction (see [Repositories](/concepts/repositories/#saving)). To save several entities of the module at once, pass them all to one `persist`.

:::tip
`persist([first, second])` saves both or neither. Two separate `persist` calls are two transactions: the first stays saved if the second fails.
:::

Who runs the use case, the *actor*, comes from the request or the event that started it, and every event it publishes records it. See [Actor and scope](/concepts/actor-and-scope/).

## Options

`@UseCase()` takes one option:

| Option | Default | What it does |
|---|---|---|
| `retryOnConflict` | `true` | `false` turns off the retries on a conflict, for this use case and for the whole call it is part of. |

```ts
@UseCase({ retryOnConflict: false })
async notifyAssignee(input: TaskNotifyAssigneeInput): Promise<TaskDTO> {
  // ...
}
```

:::caution
A retry runs your whole method again. If it sends an email or calls another service before the save, that happens twice. Turn retries off for it, or do that work in a worker reacting to an event.
:::

## Retries on a conflict

Two requests can change the same task at once. The second save then fails with a *concurrency conflict*:

- `StaleVersion`: someone saved the row after you read it.
- `DuplicateValue`: a unique value was taken in the meantime.
- `TransactionConflict`: on Postgres or MySQL, the database refused the transaction because another got in the way.

The use case catches these, waits a little and runs your whole method again, which reads the row again. Any other error goes straight to the caller.

You set how in the context's `conflictRetries` option:

| Field | Default | What it is |
|---|---|---|
| `times` | `3` | Retries at most, after the first run. |
| `duplicates` | `1` | Of those, how many may follow a `DuplicateValue`. Never more than `times`. |
| `backoffMs` | `10` | Before retry *n*, it waits a random time up to `backoffMs × n` milliseconds. |

```ts
new ContextBase({
  name: 'tasks',
  platform,
  database,
  conflictRetries: { times: 5 },
})
```

Only the outermost use case retries. When one use case calls another, a conflict in the inner one goes up to the outer one, which runs again from the start.

When the retries run out, the conflict reaches the caller: HTTP answers it with `409` (see [Errors](/concepts/errors/)).

## The generated use cases

`newt add module` writes five use cases. Every module reads the same way:

| Use case | Takes | Returns | When nothing matches |
|---|---|---|---|
| `create(input)` | a `TaskCreateInput` | the new `TaskDTO` | |
| `get(id)` | a `string`, the id | one `TaskDTO` | throws `TaskNotFound` |
| `find(criteria, sort?)` | a `TaskFilter`, a `TaskSort` | `TaskDTO[]` | `[]` |
| `paginate(criteria, page)` | a `TaskFilter`, a `PageRequest` | `Page<TaskDTO>`, newest first | a page with no items |
| `count(criteria)` | a `TaskFilter` | how many, a `number` | `0` |

```ts title="src/contexts/tasks/modules/task/task.module.ts"
@UseCase()
async create(input: TaskCreateInput): Promise<TaskDTO> {
  const props = TaskCreateInput.parse(input)
  const task = Task.create(props)
  await this.repository.persist(task)
  return task.toDTO()
}

@UseCase()
async get(id: string): Promise<TaskDTO> {
  const [task] = await this.repository.find(
    { id: new TaskId(id) },
    { limit: 1 },
  )
  if (!task) {
    throw new TaskNotFound()
  }
  return task.toDTO()
}

@UseCase()
async find(
  criteria: TaskFilter,
  sort?: TaskSort,
): Promise<TaskDTO[]> {
  const found = await this.repository.find(
    TaskFilter.toCriteria(criteria),
    { orderBy: TaskFilter.toOrder(sort) },
  )
  return found.map(each => each.toDTO())
}

@UseCase()
async paginate(
  criteria: TaskFilter,
  page: PageRequest,
): Promise<Page<TaskDTO>> {
  const found = await this.repository.paginate(
    TaskFilter.toCriteria(criteria),
    page,
    { newestFirst: true },
  )
  return mapPage(found, each => each.toDTO())
}

@UseCase()
async count(criteria: TaskFilter): Promise<number> {
  return this.repository.count(TaskFilter.toCriteria(criteria))
}
```

A search by text has its own shape: `search(text, page)`, where `text` is a `SearchText` and `page` a `PageRequest`. `get` reads one by its id; to read one by any other field, use `find`. To count by a field (how many of each kind), call `count` once a value. The lint rule `use-case-reads` keeps `find`, `get`, `paginate` and `count` free of text, `count` to exactly `(criteria)`, and `search` to exactly those two parameters.

## Rules the lint holds

- **Every public method of a module is a use case** (`use-case-public-methods`). A method only the module calls is `private`.
- **Another module is called once for a batch, never once per item** (`use-case-batched`).
- **Outputs show entities, never the ids they keep** (`use-case-resolved`). See [References to other modules](#references-to-other-modules).
- **Inputs say what they are** (`use-case-params`). A parameter is a type of the module's contract, or one attribute (an id) as a plain `string` or `number`; never `unknown`, `any` or an object written in place. A parameter typed with an input (`z.input<typeof XInput>`) is parsed with `XInput` in the use case, or in a private method it hands it to.

## Calling one use case from another

From the same module, call it on `this`:

```ts
const task = await this.get(id)
```

From another module of the context, call it on the module you got as a dependency (see [Services and dependencies](/concepts/services-and-deps/)):

```ts
const project = await this.deps.project.get(projectId)
```

The inner call runs as part of the outer one: one trace, one retry loop.

### The write rule

A use case reads any module, but saves only its own. If `task.completeTask` calls a use case of `project` that saves, that save throws:

```txt
[write rule] task.completeTask writes to tasks.project outside a worker: write it from a worker reacting to an event
```

To change a project when a task is completed, either `project` reacts to the task's event in a worker of its own (see [Events and subscriptions](/concepts/events/)), or, when `project` cannot use `task`, the task's save defers a [flow](/concepts/flows/) whose step calls a use case of `project`. Each module then saves in its own transaction, and a failure in one does not undo the other.

A second check holds even inside workers and the steps of flows: one transaction saves one module. Saving two modules in one transaction throws `[write rule] … one module per transaction`.

The context's `writeRule` option sets what a broken rule does:

| Value | What happens |
|---|---|
| `'error'` (default) | The save throws. |
| `'warn'` | It logs a warning once per place, and goes on. |
| `'off'` | Nothing. |

## References to other modules

A use case never returns an id it keeps of another module's entity: it returns the entity's DTO, which shows that entity in its place, `customer` and not `customerId`. Declare the references on the entity (see [Entities](/concepts/entities/#references-to-other-modules)) and give its repository how they load (see [Repositories](/concepts/repositories/#references-to-other-modules)): `find`, `get`, `paginate` and every other use case then return `toDTO()`, with nothing more to do. There is one `find`, never a `findWithCustomer`.

Reads come whole from the repository. A write gives the entity what its input names: the use case loads it from the other module, in one `find` per reference, and takes each one with `referenced`, which throws `ReferenceNotFound` (`400`) when it is not there, before anything is saved.

```ts title="order.module.ts"
@UseCase()
async create(input: OrderCreateInput): Promise<OrderDTO> {
  const { customerId, lines } = OrderCreateInput.parse(input)
  const customers = await this.deps.customer.find({ id: customerId })
  const products = await this.deps.product.find({ field: 'id', op: 'in', value: lines.map(line => line.productId) })

  const order = Order.create({
    customer: referenced(customers, customerId, 'customer'),
    lines: lines.map(({ productId, quantity }) => ({ product: referenced(products, productId, 'product'), quantity })),
  })
  await this.repository.persist(order)
  return order.toDTO()
}

@UseCase()
async changeCustomer(input: OrderChangeCustomerInput): Promise<OrderDTO> {
  const { id, customerId } = OrderChangeCustomerInput.parse(input)
  const [order] = await this.repository.find({ id }, { limit: 1 })   // whole, as every read
  if (!order) {
    throw new OrderNotFound()
  }
  const customers = await this.deps.customer.find({ id: customerId })
  order.changeCustomer({ customer: referenced(customers, customerId, 'customer') })
  await this.repository.persist(order)   // stores the new customerId
  return order.toDTO()
}
```

- Load each reference of the input in one call: every product of the lines in one `find`, never one per line.
- What comes from another module is as it is now. What must stay as it was when the order was placed, as the price of a line, is kept on the line.
- Inputs take ids, `customerId`; outputs show entities, `customer`.

The lint rule `use-case-resolved` refuses a use case that returns an id it keeps, and `use-case-batched` a call to another module once per item.

## With the CLI

```sh
newt add use-case tasks/task complete-task
```

It adds the method to `task.module.ts`, its input to `task.contract.ts`, the input's type to `index.ts` and a test. It refuses the names `count`, `find`, `get`, `paginate` and `search`. To call it over HTTP, add an endpoint with `newt add route`. See [`newt add use-case`](/reference/cli/add-use-case/) and [`newt add route`](/reference/cli/add-route/).

```ts title="src/contexts/tasks/modules/task/task.contract.ts"
export const TaskCompleteTaskInput = z.object({
  id: TaskFields.shape.id,
})
export type TaskCompleteTaskInput = z.input<typeof TaskCompleteTaskInput>
```
