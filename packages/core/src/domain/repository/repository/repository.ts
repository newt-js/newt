import { now }                 from '../../clock/clock'
import type { Criteria }       from '../../criteria/criteria/criteria'
import { allOf }               from '../../criteria/criteria/criteria'
import { Entity }              from '../../entity/entity/entity'
import type { EntitySchema }   from '../../entity/entity/entity'
import { forRepository }       from '../../entity/entity/entity'
import type { EventPublisher } from '../../events/event-bus'
import type { Loads }          from '../../module/resolve-reference/resolve-reference'
import type { Resolved }       from '../../module/resolve-reference/resolve-reference'
import { resolveReference }    from '../../module/resolve-reference/resolve-reference'
import type { Page }           from '../../pagination/pagination'
import type { PageRequest }    from '../../pagination/pagination'
import { toPage }              from '../../pagination/pagination'
import { UseCaseRunner }       from '../../use-case/use-case-runner/use-case-runner'
import type { ValueOf }        from '../../value-objects/plain/plain'
import { plain }               from '../../value-objects/plain/plain'
import type { Primitive }      from '../../value-objects/value-object/value-object'
import type { ValueObject }    from '../../value-objects/value-object/value-object'
import { BaseRepository }      from '../base-repository/base-repository'
import type { SaveHooks }      from '../base-repository/base-repository'
import type { FindOptions }    from '../records'
import type { NewRow }         from '../records'
import type { Records }        from '../records'
import type { Row }            from '../records'
import type { RowCount }       from '../records'
import type { StoredRow }      from '../records'
import type { Transactions }   from '../transactions/transactions'

export type RepositoryDeps = {
  /** Where a repository reads its table: the context's database. */
  readonly database: { records<Row extends StoredRow>(table: string): Records<Row> }
  readonly transactions: Transactions
  readonly bus: EventPublisher
  readonly useCaseRunner?: UseCaseRunner | undefined
}

export type ReadOptions<Row> = FindOptions<Row> & { everyScope?: boolean | undefined }

/** The value object a field holds the value of, by its brand: an OrderId for an order's `id`. */
type ObjectOf<V> = V extends ValueOf<infer O extends ValueObject<Primitive>> ? O : never

/** A field's value, or the value object it holds the value of: `{ id: orderId }`. */
type Given<Row> = { [K in keyof Row]: Row[K] | ObjectOf<Row[K]> }

/** What a repository is asked for: criteria of its rows, with value objects where their values go. */
export type RepositoryCriteria<Row> = Criteria<Given<Row>>

export type RepositoryScope<Row extends StoredRow = StoredRow> = { field: Extract<keyof Row, string>, current: () => string }

export type RepositoryOptions<Row extends StoredRow = StoredRow, References = {}> = {
  softDelete?: boolean | undefined
  scope: RepositoryScope<Row> | 'none'
} & ([keyof References] extends [never]
  ? { references?: undefined }
  /** How each entity its entity references loads, through the other module's use case: every read resolves them. */
  : { references: Loads<References> })

type SoftDeletedRow = StoredRow & { deletedAt: string | null, updatedAt: string }

const NOT_DELETED: Criteria<SoftDeletedRow> = Object.freeze({ deletedAt: null })

/** The entities of other modules an entity references, as it declares them: `{ customerId: CustomerDTO }`. */
export type ReferencesOf<E> = E extends { readonly '~references'?: infer R } ? NonNullable<R> : {}

/** The row an entity is kept in, read from its schema: its fields as JSON, and its version. */
export type RowOf<E> = E extends { readonly '~schema'?: infer S } ? NonNullable<S> extends infer T extends EntitySchema ? Row<T> & StoredRow : never : never

/** A row with the entities it references in place of their ids: what an entity is built from. */
export type ResolvedRow<E, R = RowOf<E>> = Resolved<R, ReferencesOf<E>>

export abstract class Repository<
  E extends Entity<EntitySchema>,
  Row extends StoredRow = RowOf<E>,
  D extends RepositoryDeps = RepositoryDeps,
> extends BaseRepository<E, D> {

  /** The rows of its table, as the database gives them. */
  protected readonly records: Records<Row>

  /** `table` is the table it keeps its entities in: `super(base, 'order', { scope: 'none' })`. */
  constructor(deps: D, table: string, private readonly options: RepositoryOptions<Row, ReferencesOf<E>>) {
    super(deps)
    this.records = deps.database.records<Row>(table)
  }

  /** An entity from its row, with the entities it references in place of their ids. */
  protected abstract toEntity(row: ResolvedRow<E, Row>): E

  protected toRow(entity: E): NewRow<Row> {
    const row = entity[forRepository].storedFields() as Record<string, unknown>
    return (this.options.softDelete ? { ...row, deletedAt: null } : row) as NewRow<Row>
  }

  protected toChanges(entity: E): Partial<NewRow<Row>> {
    const changes = Object.entries(entity.getChanges() ?? {}).map(([field, value]) => [field, value === undefined ? null : value])
    const row: Record<string, unknown> = { ...Object.fromEntries(changes), updatedAt: entity[forRepository].storedFields().updatedAt }
    return row as Partial<NewRow<Row>>
  }

  async find(criteria: RepositoryCriteria<Row> = {}, options: ReadOptions<Row> = {}): Promise<E[]> {
    const { everyScope, ...findOptions } = options
    const rows = await this.records.find(this.visible(criteria, everyScope), findOptions)
    const { references } = this.options
    const resolved = references ? await resolveReference(rows, references as object) : rows
    return resolved.map(row => this.toEntity(row as ResolvedRow<E, Row>))
  }

  count(criteria?: RepositoryCriteria<Row>, options?: { everyScope?: boolean | undefined }): Promise<number>
  count<K extends keyof Row & string>(criteria: RepositoryCriteria<Row> | undefined, options: { by: readonly K[], everyScope?: boolean | undefined }): Promise<RowCount<Row, K>[]>
  count<K extends keyof Row & string>(criteria: RepositoryCriteria<Row> = {}, options: { by?: readonly K[], everyScope?: boolean | undefined } = {}): Promise<number | RowCount<Row, K>[]> {
    const visible = this.visible(criteria, options.everyScope)
    return options.by ? this.records.countBy(visible, options.by) : this.records.count(visible)
  }

  async paginate(criteria: RepositoryCriteria<Row>, page: PageRequest, options: { newestFirst?: boolean | undefined, everyScope?: boolean | undefined } = {}): Promise<Page<E>> {
    const { newestFirst, everyScope } = options
    const next = page.cursor ? allOf(criteria as Criteria<Row>, { id: { [newestFirst ? 'lt' : 'gt']: page.cursor } } as Criteria<Row>) : criteria
    const orderBy = newestFirst ? [{ field: 'id', direction: 'desc' }] as FindOptions<Row>['orderBy'] : undefined
    const [entities, total] = await Promise.all([
      this.find(next, { limit: page.size + 1, orderBy, everyScope }),
      this.count(criteria, { everyScope }),
    ])
    return toPage(entities, { size: page.size, cursor: entity => entity.id, total })
  }

  async purge(criteria: RepositoryCriteria<Row>): Promise<number> {
    let removed = 0
    await this.saveRows(async () => {
      removed = await this.records.deleteMany(plain(criteria) as Criteria<Row>)
    })
    return removed
  }

  async persist(entities: E | readonly E[], hooks?: SaveHooks): Promise<void> {
    await this.save(Array.isArray(entities) ? [...entities] : [entities as E], entity => this.write(entity), hooks)
  }

  protected async write(entity: E): Promise<void> {
    this.assertInScope(entity)
    if (entity.isNew) {
      return this.records.insert(this.toRow(entity))
    }
    if (entity.isDeleted) {
      if (!this.options.softDelete) {
        return this.records.delete(entity.id, entity.version)
      }
      const at = now().toISOString()
      const stamp: Partial<NewRow<SoftDeletedRow>> = { deletedAt: at, updatedAt: at }
      return this.records.update(entity.id, entity.version, stamp as Partial<NewRow<Row>>)
    }
    return this.records.update(entity.id, entity.version, this.toChanges(entity))
  }

  /** What it is asked for, with each value object as its value, in the scope it sees. */
  private visible(given: RepositoryCriteria<Row>, everyScope = false): Criteria<Row> {
    const criteria = plain(given) as Criteria<Row>
    const { softDelete, scope } = this.options
    const scoped = scope !== 'none' && !everyScope ? allOf(criteria, { [scope.field]: scope.current() } as Criteria<Row>) : criteria
    return softDelete ? allOf(scoped, NOT_DELETED as Criteria<Row>) : scoped
  }

  private assertInScope(entity: E): void {
    const { scope } = this.options
    if (scope === 'none') {
      return
    }
    const value = (entity[forRepository].storedFields() as Record<string, unknown>)[scope.field]
    const stored = entity.isNew ? value : (entity[forRepository].savedState().initial as Record<string, unknown>)[scope.field]
    for (const each of [value, stored]) {
      if (each !== scope.current()) {
        throw new Error(`${entity.constructor.name} ${entity.id} belongs to ${scope.field} '${String(each)}', not to the current one: a repository saves only its scope's`)
      }
    }
  }
}
