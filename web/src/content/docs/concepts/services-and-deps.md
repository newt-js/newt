---
title: Services and dependencies
description: Where logic shared by several use cases goes, and how a module uses another module of its context.
sidebar:
  order: 8
---

A service is a function that several use cases of one module share. A dependency is something a module gets from outside when it is built, most often another module of its context whose use cases it calls.

Both keep a module small without breaking its edges: a service stays inside the module, and a dependency is the only door to another one.

## Services

A service lives in the module's `services/` folder, one file each:

```ts title="src/contexts/tasks/modules/task/services/due-dates.ts"
import type { TaskDTO } from '../task.contract'

export function dueDates(task: TaskDTO): TaskDTO {
  return task
}
```

Use cases import it and call it:

```ts
import { dueDates } from './services/due-dates'
```

Write a service when two use cases repeat the same steps, such as a calculation or a check that needs several reads. A rule about one task belongs in the [entity](/concepts/entities/) instead, where every use case gets it.

:::tip
A service is a plain function. It needs no class, no decorator and no registration, and you test it by calling it.
:::

A service belongs to its module. The lint rule `module-imports` lets other modules import only what a module's `index.ts` offers (the types of its module, its DTOs and its events, and its errors), so no other module can import its services.

## Dependencies

A module that needs another module of its context gets it as a dependency. In Newthub, `task` uses `project`.

Its dependencies are a type in `<module>.deps.ts`:

```ts title="src/contexts/tasks/modules/task/task.deps.ts"
import type { Project_Module } from '../project'

export type Task_Deps = {
  project: Project_Module
}
```

The context's `initialize`, in `tasks.context.ts`, builds `project` first and hands it to `task`:

```ts title="src/contexts/tasks/tasks.context.ts"
static initialize(
  base: ContextBase,
): Tasks_Context {
  const project = Project_Module.initialize(base)
  const task = Task_Module.initialize(base, {
    project,
  })
  return new Tasks_Context(base, { project, task })
}
```

The module keeps them and passes them to `Module`'s constructor:

```ts title="src/contexts/tasks/modules/task/task.module.ts"
private constructor(
  base: ContextBase,
  private readonly repository: Task_Repository,
  private readonly deps: Task_Deps,
) {
  super('task', base, deps)
  // ...
}
```

A use case then calls the other module's use cases:

```ts
@UseCase()
async moveToProject(input: TaskMoveToProjectInput): Promise<TaskDTO> {
  const { id, projectId } = TaskMoveToProjectInput.parse(input)
  const project = await this.deps.project.get(projectId)
  // ...
}
```

Passing `deps` to `super` lets newt describe the app: `describeApplication` lists, for each module, the modules it uses. A dependency may also be another context, whole, or any object your module needs, such as a client for an outside service.

## What is allowed

- **Read through another module's use cases.** `this.deps.project.get(...)`, `find(...)` and `paginate(...)` are fine.
- **Do not save through them.** A use case saves only its own module: a use case of `project` that saves, called from `task`, breaks the [write rule](/concepts/use-cases/#the-write-rule) and throws. To change a project when something happens to a task, publish an event and let `project` react to it in a worker (see [Events and subscriptions](/concepts/events/)).
- **No cycles.** If `task` uses `project`, `project` cannot use `task`, even through a third module. `newt add deps` refuses a cycle.
- **Another context, whole.** `newt add deps chat/message tasks` gives `message` the `tasks` context, and it calls the modules `tasks` publishes: `this.deps.tasks.project.get(id)`. See [how contexts talk to each other](/concepts/contexts-and-modules/#how-contexts-talk-to-each-other).

This is what `task` may reach of `project`, and what the lint refuses:

```mermaid
flowchart TD
  T["task module"] -->|"this.deps.project: use cases, events"| P["project.module.ts"]
  T -->|"imports from '../project'"| S["project's index.ts: types of its module, DTOs and events; its errors"]
  T -.->|"refused by lint"| X["project's fields, contract, entity, repository, value objects, endpoints, workers, services"]
  P -.->|"refused: a cycle"| T
```

What the lint checks:

| Rule | What it refuses |
|---|---|
| `module-imports` | Importing anything of another module but what its `index.ts` offers: its entity, repository, fields, contract, value objects, endpoints, workers or services. |
| `module-index` | An `index.ts` that offers more than the types of its module, its DTOs and its events, and its errors. |
| `module-files` | A file or folder a module does not have. `services/` and `<module>.deps.ts` are allowed. |
| `module-transactions` | A module opening a transaction of its own. |

:::caution
Do not import another module's repository to read its table "just this once". The lint refuses it: you would read its data behind its use cases, and a change to that module could break yours. Call its use case.
:::

:::note
An id a module keeps of another module's entity, such as `projectId` on a task, is a value object of its own module, `class ProjectId extends Uuid`: hand `project` its value, `projectId.value`. See [Value objects](/concepts/value-objects/).
:::

## Nested resources

Some URLs put one resource inside another: the notes of a folder answer at `/notes/api/folders/:folderId/notes`. Say a `notes` context has two modules, and `note` uses `folder` to check that a folder exists before it puts a note in it. `folder` cannot serve that URL: it would need `note`, and `note` already uses `folder`, a cycle.

So newt follows two rules:

- **A nested endpoint belongs to the module it reads or changes**, and is written on the group the parent exposes.
- **A parent never uses its children.** It emits events that they follow, and they tell it what it must know through their workers.

### The child writes its endpoints on the parent's group

Every module's api function returns its endpoints and its groups, and the module keeps them in `api`. `folder` exposes `collection`, a group at `/folders`, and `item`, a group at `/folders/:folderId`; neither does anything of its own:

```ts title="src/contexts/notes/modules/folder/folder.api.ts"
collection: group('/folders'),
item: group('/folders/:folderId'),
```

Once `note` uses `folder` (`newt add deps notes/note folder`), its api function takes its deps, and writes the notes of a folder on that group. `params.folderId` is typed:

```ts title="src/contexts/notes/modules/note/note.api.ts"
export function noteApi(notes: Note_Module, deps: Note_Deps) {
  return {
    endpoints: [
      deps.folder.api.item.get('/notes', {
        query: PageQuery,
        handler: ({ params, query }) => notes.paginateInFolder(params.folderId, query),
      }),
      // ...
    ],
    // ...
  }
}
```

If `folder` moves its URL, its notes move with it. Its use case reads the folder through `folder`, so a folder that does not exist answers `404` instead of an empty list:

```ts title="src/contexts/notes/modules/note/note.module.ts"
@UseCase()
async paginateInFolder(
  folderId: string,
  page: PageRequest,
): Promise<Page<NoteDTO>> {
  await this.deps.folder.get(folderId)
  return this.paginate({ folderId }, page)
}
```

A child exposes its groups too, made from its parent's, and its own children write theirs on them. So the comments of a note are written on `deps.note.api.item`:

```ts title="src/contexts/notes/modules/note/note.api.ts"
collection: deps.folder.api.item.group('/notes'),
item: deps.folder.api.item.group('/notes/:noteId'),
```

The [`route-parent`](/reference/lint/#newtroute-parent) rule checks that no module writes another's path.

### Who may enter the parent

Say only the members of a folder may see what is inside it, and the members are a module, `folderMember`, that uses `folder`. `folder` cannot ask it, and no child should check for all the others. Who may enter is the context's to say, with a [guard](/concepts/http/#guards):

```ts title="src/contexts/notes/notes.context.ts"
base.router.guard('/folders/:folderId', async request => {
  await folderMember.current(request.params.folderId)
})
```

It covers the folder's own endpoints and those its children write under it, without any module knowing of it.

### The parent changes, the children follow

Deleting a folder should delete its notes. `folder` deletes the folder and emits `folder.deleted`; `note` subscribes to it through its deps with a worker, which the module holds in a field, `readonly deleteInFolderOnFolderDeleted = new Note_DeleteInFolder_On_Folder_Deleted()`, and deletes the folder's notes in a job:

```ts title="src/contexts/notes/modules/note/workers/note.delete-in-folder.on.folder.deleted.ts"
export class Note_DeleteInFolder_On_Folder_Deleted extends Worker<Note_Module, Note_Deps> {

  event({ folder }: Note_Deps) {
    return folder.events.deleted
  }

  run(notes: Note_Module, deleted: Folder_Deleted['data']) {
    return notes.deleteInFolder(deleted.id.value)
  }

}
```

### The children change, the parent keeps track

Say a folder shows how many notes it has. `folder` cannot listen to `note`, which it does not use, and `note` never listens to its own events. So the save of a note defers a [flow](/concepts/flows/) that counts the folder's notes and tells `folder`, each in a step:

```ts title="src/contexts/notes/modules/note/note.module.ts"
private async save(note: Note, folderId: string): Promise<void> {
  await this.repository.persist(note, {
    defer: [this.flow(this.countInFolder, { folderId }, { key: `folder:${folderId}` })],
  })
}

/** Tells its folder how many notes it has. */
@Flow()
private async countInFolder(step: Step, { folderId }: { folderId: string }): Promise<void> {
  const notes = await step('count', () => this.repository.count({ folderId }))
  await step('folder', () => this.deps.folder.countNotes({ id: folderId, notes }))
}
```

The key makes many notes saved at once count once. Composing use cases of several modules is the job of workers and flows: an endpoint only reads and calls.

## With the CLI

```sh
newt add service tasks/task due-dates
newt add deps tasks/task project
```

`newt add service` writes `services/due-dates.ts`, a function on the module's DTO. `newt add deps` writes `task.deps.ts` (or adds a line to it), passes `{ project }` in `Tasks_Context.initialize` and wires the module's constructor and its api. Given a context instead of a module, it gives the module that whole context. It refuses a module using itself, and a cycle. See [`newt add service`](/reference/cli/add-service/) and [`newt add deps`](/reference/cli/add-deps/).
