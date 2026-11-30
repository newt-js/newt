---
title: Flows
description: What a save of a module should also do, deferred in that same save and run step by step on the worker.
sidebar:
  order: 9.5
---

A flow is what a save of a module should also do, once it commits: tell a project how many of its tasks are done, spend the link a password was set with, send an invitation's email. The save defers it, newt keeps it with the save, and the worker runs it step by step, each step a use case.

Flows exist because a module never listens to its own events. Its events are for the other modules; what its own save brings about, it says right there, in the save.

## Deferring a flow

A flow is a private method of the module, marked `@Flow()`. It takes `step` and its input. A save defers it with `defer`:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
import { Flow } from '@newt-js/core'
import type { Step } from '@newt-js/core'

@UseCase()
async complete(input: TaskCompleteDTO): Promise<TaskDTO> {
  const { id } = TaskCompleteSchema.parse(input)
  const task = await this.taskOf(id)
  task.complete(this.base.clock.now())
  const { projectId } = task.toDTO()
  await this.repository.persist(task, {
    defer: [this.flow(this.countDone, { projectId }, { key: `project:${projectId}` })],
  })
  return task.toDTO()
}

/** Tells its project how many of its tasks are done. */
@Flow()
private async countDone(step: Step, { projectId }: { projectId: string }): Promise<void> {
  const done = await step('count', () => this.repository.count({ projectId, state: 'done' }))
  await step('project', () => this.deps.project.setDone({ id: projectId, done }))
}
```

- `this.flow(method, input, options?)` names the flow and what it is given. Its input is JSON: it is kept in the database.
- The flow's row (in `newt_flow`) and its job (in `newt_job`) are written in the save's transaction. A save rolled back keeps no flow; a save that commits always gets its flow run.
- A flow is the module's own: `this.flow` is `protected`, so no other module defers it. It runs as `task.countDone`, which is also its queue.
- `@Flow()` is never public: a public method of a module is a use case (lint `use-case-public-methods`).

## Steps

`step(name, fn)` runs `fn` once, as a use case of its own (`task.countDone.count`), and keeps what it gives with the flow, in the same transaction as what it saves. When the flow runs again, as after a crash or a failed step, every step that ended gives back what it gave, and the flow goes on from the first one that did not.

So a step is the unit of work and of retry:

- **One step, one module saved.** A step is a use case, so it holds the [write rule](/concepts/use-cases/#the-write-rule): it saves one module. It may call a use case of another module that saves (`this.deps.project.setDone`), as a worker would.
- **What a step gives is JSON**, or nothing: it is kept as the flow's.
- **Each step has a name of its own**, written as a string. Its result is kept by its name: two steps of one name would give the second the first's result.

### Between steps

A flow that resumes runs its method again from the start, so whatever it does between steps runs again too. It must do the same each time: no time, no randomness, nothing read or written. Read and write in a step, and decide between steps on what they gave:

```ts
@Flow()
private async countDone(step: Step, { projectId }: { projectId: string }): Promise<void> {
  const done = await step('count', () => this.repository.count({ projectId, state: 'done' }))
  // Decided on what a step gave: the same each time it runs again.
  if (done === 0) {
    return
  }
  await step('project', () => this.deps.project.setDone({ id: projectId, done }))
}
```

The lint rule `flow-steps` holds it: in a `@Flow()`, `this.deps`, `this.repository` and `this.base` are used only inside a step, each step is named with a string once, and no step is inside another.

## Keys

A flow that recomputes something from what is saved, as a count, needs to run only once for many saves made close together. Give it a key:

```ts
this.flow(this.countDone, { projectId }, { key: `project:${projectId}` })
```

Flows of one name and one key wait for each other: at most one runs and one waits. A save that defers one while another already waits adds nothing, since the one waiting will read what this save wrote. Two saves at once line up on a guard named after the flow and its key, so neither misses the other.

- A key has no dots or spaces: `project:42`.
- A key groups flows of one name only: `countDone` and `countLate` of `project:42` do not wait for each other.
- Use a key only for a flow that reads what it needs when it runs. A flow that does something for each save, such as sending an email, has none.

## What a flow carries

- **Its input**, as JSON.
- **The scopes it was deferred in.** Every scope made with `defineScope` is captured when the save defers the flow and entered again when it runs, so a flow deferred inside a team's scope runs inside it. See [Scopes in jobs](/concepts/actor-and-scope/#scopes-in-jobs).
- **Not the actor.** Like a job, a flow runs as the worker. A step that must act for someone says so with `runAsActor`.

## When a flow fails

A step that throws fails the flow's job, which is tried again later with its backoff, up to the worker's `attempts` (see [Retries and dead jobs](/concepts/jobs-and-workers/#retries-and-dead-jobs)). Each try starts from the first step that did not end.

Once its job is given up on, the flow is `failed`, and the next flow waiting on its key, if any, runs all the same. Flows `done` or `failed` are deleted after a while, as old jobs are.

:::caution[What can run twice]
A step keeps what it saves in its transaction, together with its result. Anything it does outside the database, as sending an email, runs again if the step fails before it commits. Keep such a step short and make it the last thing it does before saving.
:::

## A flow or a subscription

| A module… | Writes it as |
|---|---|
| reads another module | a call to its use case, `this.deps.project.get(id)` |
| reacts to what another module did | a subscription in its own `*.workers.ts`, `tasks.on(deps.project.events.archived, 'archiveAll', …)` |
| changes another module, or itself, because of its own save | a flow it defers in that save |
| tells others what happened | an event, for them to subscribe to |

A module never subscribes to its own events: the lint rule `reaction-own-events` refuses it, and `newt add subscription` too.

## Flows of an agent module

An `AgentModule` saves its turns itself. To do something once a turn is answered, its module says which flows that save defers:

```ts
protected override answered({ id, input }: ProposalAgentTurnDTO): FlowCall[] {
  return workspaceScope.run(input.workspaceId, () => [this.flow(this.conclude, { id })])
}
```

A turn that fails defers none.

## In tests

Flows run on the worker, as jobs do. `context.settle()` waits until every job, and so every flow, is done:

```ts
await tasks.complete({ id })
await context.settle()

expect(await projects.get(projectId)).toMatchObject({ done: 1 })
```

## With the CLI

No command writes a flow yet: write the `@Flow()` method and its `defer` by hand. `newt add subscription` refuses a module's own events, and says to defer a flow instead. See [newt add subscription](/reference/cli/add-subscription/).
