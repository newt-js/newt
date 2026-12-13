import { Entity }              from '../../entity/entity/entity'
import type { EntitySchema }   from '../../entity/entity/entity'
import { forRepository }       from '../../entity/entity/entity'
import type { FlowCall }       from '../../flow/flows'
import type { Flows }          from '../../flow/flows'
import type { RepositoryDeps } from '../repository/repository'

export type SaveHooks = {
  before?: () => void | Promise<void>
  /** Flows of its module to run once it commits, kept in its transaction: each one apart from the others. */
  defer?: readonly FlowCall[] | undefined
} & (
  | { after?: undefined, guard?: string[] | undefined }
  | { after: () => void | Promise<void>, guard: string[] }
)

/**
 * `<context>.<module>.<name>`: a guard's key is shared by the whole database, so it says whose it is.
 * The name may carry what it guards, as `shop.column.board:42`.
 */
const GUARD_KEY = /^[a-z][a-z0-9-]*\.[a-z][a-zA-Z0-9]*\.[^.\s]+$/

export abstract class BaseRepository<E extends Entity<EntitySchema>, D extends RepositoryDeps = RepositoryDeps> {

  constructor(protected readonly deps: D) {}

  protected async save<T extends E>(entities: T[], write: (entity: T) => void | Promise<void>, hooks: SaveHooks = {}): Promise<void> {
    this.deps.useCaseRunner?.checkWriteRule()
    for (const entity of entities) {
      entity[forRepository].assertSavable()
    }
    const changed = new Set(entities.filter(entity => entity.hasPendingChanges))
    await this.saving(hooks.guard, hooks.defer, async () => {
      const saved = entities.map(entity => ({ entity, state: entity[forRepository].savedState() }))
      this.deps.transactions.afterRollback(() => {
        for (const { entity, state } of saved) {
          entity[forRepository].restoreSaved(state)
        }
      })
      await hooks.before?.()
      for (const entity of changed) {
        await write(entity)
        entity[forRepository].markPersisted()
      }
      await hooks.after?.()
      for (const entity of entities) {
        const events = entity[forRepository].takeEvents()
        if (!changed.has(entity)) {
          continue
        }
        for (const event of events) {
          await this.deps.bus.publish(event)
        }
      }
    })
  }

  protected async saveRows(write: () => void | Promise<void>, options: { guard?: string[] | undefined } = {}): Promise<void> {
    this.deps.useCaseRunner?.checkWriteRule()
    await this.saving(options.guard, undefined, write)
  }

  private async saving(guarded: string[] = [], defer: readonly FlowCall[] = [], fn: () => void | Promise<void>): Promise<void> {
    const flows = defer.length > 0 ? this.flows() : undefined
    const guard = flows ? [...guarded, ...flows.guardsOf(defer)] : guarded
    const misnamed = guard.find(key => !GUARD_KEY.test(key))
    if (misnamed !== undefined) {
      throw new Error(`A guard is named <context>.<module>.<name>, as auth.user.setup: ${misnamed}`)
    }
    await this.deps.transactions.save(async save => {
      this.deps.useCaseRunner?.checkOneModulePerTransaction(save.modules)
      await this.deps.useCaseRunner?.receive()
      if (guard.length) {
        await this.deps.transactions.guard(guard)
      }
      await fn()
      await flows?.defer(defer)
      if (guard.length === 0 && save.read.size > 0) {
        this.deps.useCaseRunner?.checkGuardRule([...save.read])
      }
    })
  }

  private flows(): Flows {
    const flows = this.deps.useCaseRunner?.flows
    if (!flows) {
      throw new Error('A save defers flows in a context, which keeps them')
    }
    return flows
  }
}
