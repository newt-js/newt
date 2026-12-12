/** docs/newt/modules-together.md: deps, events, workers, flows, tasks and email. */
export const MODULES_TOGETHER_MD = `# Modules working together

| A module… | Writes it as |
|---|---|
| reads another module | a call to its use case: \`await this.deps.workspace.get(id)\` |
| reacts to what another module did | a worker, a class of its own \`workers/\` |
| changes another module, or itself, because of its own save | a flow its save defers |
| tells others what happened | an event its entity tracks |
| does something on a clock | a task, a class of its own \`tasks/\` |

A use case saves only its own module: calling a use case of another module that saves throws
\`[write rule]\`. Workers and the steps of flows may, one module per step.

## Using another module

\`bunx newt add deps work/note workspace\` lets \`note\` use \`workspace\`: it writes \`note.deps.ts\`, passes
\`{ workspace }\` to \`Note_Module.initialize\` in \`work.context.ts\`, and the module keeps it as \`this.deps.workspace\`.

- Call its use cases: \`this.deps.workspace.get(id)\`, \`find(…)\`, \`paginate(…)\`.
- Of its files, import only what its \`index.ts\` offers, from its folder: \`import type { WorkspaceDTO } from '../workspace'\`,
  and its errors as values, to tell them apart with \`instanceof\`. Its fields, entity, repository and services are its own.
- No cycles: if \`note\` uses \`workspace\`, \`workspace\` never uses \`note\`, even through a third module.
- Call it once for a list, never once per item: \`find({ field: 'id', op: 'in', value: ids })\`.

## Events

\`bunx newt add event work/workspace archived\` writes \`events/workspace-archived.ts\`:

\`\`\`ts
export class Workspace_Archived extends DomainEvent<typeof WorkspaceFields> {

  static readonly eventName = 'workspace.archived'
  static readonly schema = WorkspaceFields

}
\`\`\`

and adds it to the module's \`events\`, in \`workspace.module.ts\`, so other modules can subscribe, those of other
contexts too: an emitter goes by the bus of the context that publishes it.

\`\`\`ts
readonly events = {
  created: new DomainEventEmitter(this.bus, Workspace_Created),
  archived: new DomainEventEmitter(this.bus, Workspace_Archived),
}
\`\`\`

Then, as it says, track it in the entity method that makes the change:
\`this.trackEvent(new Workspace_Archived(this.data))\`. It goes out when \`persist\` saves the entity, in the same
transaction.

A payload is JSON: no \`.transform()\` and no \`.default()\` in its schema.

## Workers

\`bunx newt add worker work/note archive-in-workspace --on workspace/archived\` runs a use case of \`note\` each time a
workspace is archived. The use case must exist first (\`newt add use-case\`). It writes
\`workers/note.archive-in-workspace.on.workspace.archived.ts\`:

\`\`\`ts
export class Note_ArchiveInWorkspace_On_Workspace_Archived extends Worker<Note_Module, Note_Deps> {

  event(deps: Note_Deps) {
    return deps.workspace.events.archived
  }

  run(notes: Note_Module, archived: Workspace_Archived['data']) {
    return notes.archiveInWorkspace({ workspaceId: archived.id.value })
  }

}
\`\`\`

and holds it in a field of \`Note_Module\`, \`readonly archiveInWorkspaceOnWorkspaceArchived = new Note_ArchiveInWorkspace_On_Workspace_Archived()\`:
the context runs it when it opens, with the module's deps.
Its file and its class say what it runs and on what: \`<module>.<use-case>.on.<module>.<event>\`, with the context
before the module for an event of another context (\`note.forget.on.auth.user.deleted.ts\`).

\`event\` is the event it runs on; \`run\` calls one use case of its module with what the event carries. newt gives the
event's id as \`workspaceId\` when the use case's input takes it (\`workspaceId: NoteFields.shape.workspaceId\`), and as \`id\`
otherwise: add the field before adding the worker, or change \`run\`. \`readonly attempts\` and \`when(payload)\` are
optional. The use case runs later, on the worker, as a job kept in the context's database:

- It is retried when it throws, 5 times by default, and may run twice: make it safe to repeat.
- Nobody is signed in: \`currentActor()\` throws. Take who did it from \`run\`'s third argument, \`meta.actor\`.
- It runs in no scope: enter the account's scope from the payload, \`workspaceScope.run(workspaceId, …)\`.
- It writes once, and last: its first \`persist\` marks the event as handled, so what comes after it is never retried.
  Send an email before the write; save a list with one \`persist([…])\`, never one per item.

\`\`\`ts
@UseCase()
async archiveInWorkspace(input: NoteArchiveInWorkspaceInput): Promise<void> {
  const { workspaceId } = NoteArchiveInWorkspaceInput.parse(input)
  await workspaceScope.run(workspaceId, async () => {
    const notes = await this.repository.find({ archivedAt: null })
    notes.forEach(note => note.archive())
    await this.repository.persist(notes)
  })
}
\`\`\`

A module never runs a worker on its own events: they are for the others. What its own save should also do is a flow.

## Flows

A flow is what a module's save should also do once it commits: tell the workspace how many notes it has, send the
email of an invitation. The save defers it, and the worker runs it step by step. No command writes one.

\`\`\`ts
import { Flow }      from '@newt-js/core'
import type { Step } from '@newt-js/core'

@UseCase()
async create(input: NoteCreateInput): Promise<NoteDTO> {
  // …
  await this.repository.persist(note, {
    defer: [this.flow(this.countInWorkspace, { workspaceId }, { key: \`workspace:\${workspaceId}\` })],
  })
  return note.toDTO()
}

/** Tells its workspace how many notes it has. */
@Flow()
private async countInWorkspace(step: Step, { workspaceId }: { workspaceId: string }): Promise<void> {
  const noteCount = await step('count', () => this.repository.count({}))
  await step('workspace', () => this.deps.workspace.countNotes({ id: workspaceId, noteCount }))
}
\`\`\`

- A flow is a \`private\` method marked \`@Flow()\`, taking \`step\` and its input, which is JSON.
- Each \`step('name', fn)\` is a use case of its own that saves at most one module, and keeps what it returns (JSON).
  When the flow runs again after a failure, the steps that ended give back what they gave.
- \`this.repository\`, \`this.deps\` and \`this.base\` are used only inside a step. Between steps, decide only on what
  steps gave: no time, no randomness, no reads.
- Each step has its own name, a string written in place.
- A \`key\` makes many saves close together run the flow once: for a flow that reads what it needs, as a count.
  A flow that does something per save, as an email, takes no key.
- A flow keeps the scopes it was deferred in, not the actor.

## Tasks

\`bunx newt add task work/note purge-archived --cron "0 3 * * *"\` adds the use case, writes
\`tasks/note.purge-archived.ts\` and holds it in a field of \`Note_Module\`,
\`readonly purgeArchivedTask = new Note_PurgeArchived_Task()\`, which the context runs at its cron:

\`\`\`ts
export class Note_PurgeArchived_Task extends Task<Note_Module> {

  readonly cron = '0 3 * * *'

  run(notes: Note_Module) {
    return notes.purgeArchived()
  }

}
\`\`\`

The cron is in UTC. The use case takes no input, runs with no actor and no scope, and runs once across all instances.
To read every account's rows, pass \`{ everyScope: true }\`. \`this.repository.purge(criteria)\` deletes many rows at once,
with no events: it is for clean-up.

## Email

\`this.base.email.send({ to, subject, text, html? })\` sends one. Send it from a worker or a flow's step, which retry
when the server is down, before the write. A job may run twice, so the same email may go out twice: make it harmless.
In tests nothing goes out, and \`context.email.sent\` has them all.
`
