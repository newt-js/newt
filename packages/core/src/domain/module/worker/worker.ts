import type { EventMeta }   from '../../events/event/event-meta'
import type { Json }        from '../../events/event/json'
import type { EventSource } from '../../events/subscription/event-source'

/**
 * What a module runs on an event of another: one use case of its own, given what the event carries. A class of
 * `workers/`, named after what it does, `Item_Archive_On_Workspace_Archived` in
 * `item.archive.on.workspace.archived.ts`, which its queue is named after: `item.archive_on_workspace.archived`.
 * Its module holds it in a field, `readonly archiveOnWorkspaceArchived = new Item_Archive_On_Workspace_Archived()`, and
 * its context runs it from when it opens, with what the module was given.
 */
export abstract class Worker<M, D, TPayload extends Json = any> {

  /** How many times it is tried before its event is given up on; the worker's own number, unless said. */
  readonly attempts?: number

  /** The event it runs on, of a module it uses: `deps.workspace.events.archived`. */
  abstract event(deps: D): EventSource<TPayload> & { readonly name: string }

  /** The use case it runs, with what the event carries: `items.archive({ workspaceId: workspace.id })`. */
  abstract run(module: M, payload: TPayload, meta: EventMeta): Promise<unknown>

  /** Whether it runs on this event at all: it runs on every one, unless said. */
  when?(payload: TPayload): boolean

}

/** `Item_Archive_On_Workspace_Archived`: its module, its use case, and the event it runs on. */
const WORKER_NAME = /^([A-Z][A-Za-z0-9]*)_([A-Z][A-Za-z0-9]*)_On_[A-Z][A-Za-z0-9_]*$/

/** The use case a worker of `module` runs, `archive`, read in its class's name. */
export function useCaseOfWorker(module: string, worker: object): string {
  const name = worker.constructor.name
  const found = WORKER_NAME.exec(name)
  const type = module[0]!.toUpperCase() + module.slice(1)
  if (!found || found[1] !== type) {
    throw new Error(`A worker of ${module} is named ${type}_<UseCase>_On_<Module>_<Event>, as ${type}_Archive_On_Workspace_Archived: '${name}' is not`)
  }
  return found[2]![0]!.toLowerCase() + found[2]!.slice(1)
}
