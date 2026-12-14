/**
 * What a module runs at its times: one use case of its own, at a cron. A class of `tasks/`, named after its use case,
 * `Item_PurgeArchived_Task` in `item.purge-archived.ts`, which its schedule is named after: `item.purgeArchived`.
 * Its module holds it in a field, `readonly purgeArchivedTask = new Item_PurgeArchived_Task()`, and its context runs it
 * from when it opens.
 */
export abstract class Task<M> {

  /** When it runs, as a cron of five fields: `'0 3 * * *'`, every day at three. */
  abstract readonly cron: string

  /** The use case it runs: `items.purgeArchived()`. */
  abstract run(module: M): Promise<unknown>

}

/** `Item_PurgeArchived_Task`: its module and its use case. */
const TASK_NAME = /^([A-Z][A-Za-z0-9]*)_([A-Z][A-Za-z0-9]*)_Task$/

/** The use case a task of `module` runs, `purgeArchived`, read in its class's name. */
export function useCaseOfTask(module: string, task: object): string {
  const name = task.constructor.name
  const found = TASK_NAME.exec(name)
  const type = module[0]!.toUpperCase() + module.slice(1)
  if (!found || found[1] !== type) {
    throw new Error(`A task of ${module} is named ${type}_<UseCase>_Task, as ${type}_PurgeArchived_Task: '${name}' is not`)
  }
  return found[2]![0]!.toLowerCase() + found[2]!.slice(1)
}
