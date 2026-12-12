import { isDeepStrictEqual }          from 'node:util'
import { ZodError }                   from 'zod'
import { z }                          from 'zod'
// --------------------------------------------------------
import { now as clockNow }            from '../../clock/now/now'
import type { EventRecord }           from '../../events/event/event-record'
import type { References }            from '../../module/resolve-reference/resolve-reference'
import type { Resolved }              from '../../module/resolve-reference/resolve-reference'
import type { Plain }                 from '../../value-objects/plain/plain'
import { plain }                      from '../../value-objects/plain/plain'
import { uuidV7 }                     from '../../value-objects/uuid/uuid-v7/uuid-v7'
import type { EntityInput }           from '../entity-input'
import type { EntitySchema }          from '../entity-schema'
import { DeletedEntityNotChangeable } from '../errors/deleted-entity-not-changeable/deleted-entity-not-changeable'
import { EntityAlreadyDeleted }       from '../errors/entity-already-deleted/entity-already-deleted'
import { EventWithoutChange }         from '../errors/event-without-change/event-without-change'
import { InvalidEntity }              from '../errors/invalid-entity/invalid-entity'
import { NewEntityNotDeletable }      from '../errors/new-entity-not-deletable/new-entity-not-deletable'
import { SaveRolledBack }             from '../errors/save-rolled-back/save-rolled-back'
import { UnknownEntityField }         from '../errors/unknown-entity-field/unknown-entity-field'
import { forRepository }              from '../for-repository/for-repository'
import type { EntityReferences }      from '../references/entity-references'
import { keptOf }                     from '../references/entity-references'
import { shownOf }                    from '../references/entity-references'
import type { RepositoryAccess }      from '../repository-access'
import type { SavedState }            from '../saved-state'
import { checkEntitySchema }          from '../schema/check-entity-schema/check-entity-schema'
import { FRAMEWORK_FIELDS }           from '../schema/framework-fields'
import { TIMESTAMP_FIELDS }           from '../schema/framework-fields'
import { optionalOnly }               from '../schema/optional-only/optional-only'

type Fields = Record<string, unknown>

/**
 * An entity: its schema says what it keeps, its public schema what it shows, and its references (`{ customerId:
 * CustomerDTO }`) the entities of other modules it shows in place of the ids it keeps. It is given those entities,
 * `customer`, never their ids alone, so its DTO is always whole.
 */
export class Entity<TSchema extends EntitySchema, TPublic extends EntitySchema = TSchema, TReferences extends References = {}> {
  /** Its references, for the types alone: a repository reads them to know what to load. */
  declare readonly '~references'?: TReferences
  /** The schema of what it keeps, for the types alone: a repository reads its row from it. */
  declare readonly '~schema'?: TSchema

  private initial: Fields | null
  /** What it keeps, as JSON: each value object, its value. */
  private current: Fields
  /** What it keeps, as `data` gives it: its value objects, made again from `current` once it changes. */
  private decoded: Fields | null = null
  private _isNew: boolean
  private _version: number
  private readonly publicFields: string[] | undefined
  private readonly references: EntityReferences = new Map()

  private domainEvents: EventRecord[] = []
  private deletion: 'none' | 'pending' | 'saved' = 'none'
  private changed = false
  private rolledBack = false

  protected constructor(
    protected readonly schema: TSchema,
    input: EntityInput<Resolved<z.input<TSchema>, TReferences>>,
    isNew: boolean,
    ...[publicSchema]: [TPublic] extends [TSchema] ? [publicSchema?: TPublic] : [publicSchema: TPublic]
  ) {
    const id = plain(input.id) ?? uuidV7()
    this.publicFields = checkEntitySchema(new.target, schema, publicSchema)
    if (!isNew && input.version === undefined) {
      throw new Error(`${new.target.name} read from storage comes with its version`)
    }

    const data: Fields = keptOf({ ...input, id }, schema.shape, this.references)
    for (const key of FRAMEWORK_FIELDS) {
      if (!Object.hasOwn(schema.shape, key)) {
        delete data[key]
      }
    }
    if (!isNew) {
      for (const key of Object.keys(data)) {
        if (data[key] === null && optionalOnly(schema.shape[key] as z.ZodType | undefined)) {
          delete data[key]
        }
      }
    }
    const now = isNew ? clockNow().toISOString() : undefined
    if (now) {
      data.createdAt = now
      data.updatedAt = now
    }
    this.current = plain(this.parsed(data, new.target.name, id))

    if (now) {
      this.current.createdAt = now
      this.current.updatedAt = now
    }

    this.initial = isNew ? null : structuredClone(this.current)
    this._isNew = isNew
    this._version = isNew ? 0 : input.version!
  }

  private parsed(data: Fields, entity: string, id: string): Fields {
    try {
      return this.schema.parse(data)
    } catch (error) {
      throw error instanceof ZodError ? new InvalidEntity(entity, id, error) : error
    }
  }

  get isNew(): boolean {
    return this._isNew
  }

  get version(): number {
    return this._version
  }

  get hasPendingChanges(): boolean {
    return this._isNew || this.deletion === 'pending' || this.getChanges() !== null
  }

  get id(): Plain<z.infer<TSchema>> extends { id: infer Id extends string } ? Id : string {
    return this.current.id as Plain<z.infer<TSchema>> extends { id: infer Id extends string } ? Id : string
  }

  protected get data(): z.infer<TSchema> {
    this.decoded ??= this.schema.parse(this.current) as Fields
    return this.decoded as z.infer<TSchema>
  }

  /**
   * Changes the fields it is given, and says which of them changed: a field given `undefined` is left as it is, and one
   * given what it already is does not change.
   */
  protected change(partial: { [K in keyof Omit<Resolved<z.input<TSchema>, TReferences>, 'id'>]?: Resolved<z.input<TSchema>, TReferences>[K] | undefined }): Array<Extract<keyof z.infer<TSchema>, string>> {
    if (this.deletion !== 'none') {
      throw new DeletedEntityNotChangeable()
    }
    const defined = Object.fromEntries(Object.entries(partial).filter(([, value]) => value !== undefined))
    const given = Object.entries(keptOf(defined, this.schema.shape, this.references)).filter(([key]) => key !== 'id')
    for (const [key] of given) {
      if (TIMESTAMP_FIELDS.includes(key)) {
        throw new UnknownEntityField(key, 'the framework keeps it, and a save never stores a change to it')
      }
      if (!Object.hasOwn(this.schema.shape, key)) {
        throw new UnknownEntityField(key)
      }
    }
    const parsed = this.parsed({ ...this.current, ...Object.fromEntries(given) }, this.constructor.name, this.id)

    const changed: string[] = []
    for (const [key] of given) {
      const value = plain(parsed[key])
      if (!isDeepStrictEqual(this.current[key], value)) {
        this.current[key] = value
        changed.push(key)
      }
    }
    if (changed.length) {
      this.current.updatedAt = clockNow().toISOString()
      this.changed = true
      this.decoded = null
    }
    return changed as Array<Extract<keyof z.infer<TSchema>, string>>
  }

  getChanges(): Partial<Plain<z.infer<TSchema>>> | null {
    if (this.isNew || this.deletion !== 'none' || !this.initial) {
      return null
    }

    const changes: Fields = {}
    for (const [key, value] of Object.entries(this.current)) {
      if (key === 'id' || TIMESTAMP_FIELDS.includes(key)) {
        continue
      }
      if (!isDeepStrictEqual(this.initial[key], value)) {
        changes[key] = value
      }
    }
    return Object.keys(changes).length ? changes as Partial<Plain<z.infer<TSchema>>> : null
  }

  getPrevious(): Partial<Plain<z.infer<TSchema>>> | null {
    const changes = this.getChanges()
    const { initial } = this
    if (!changes || !initial) {
      return null
    }
    return Object.fromEntries(Object.keys(changes).map(key => [key, structuredClone(initial[key])])) as Partial<Plain<z.infer<TSchema>>>
  }

  hasChanged(field: keyof z.infer<TSchema>): boolean {
    if (this.isNew) {
      return true
    }
    const changes = this.getChanges()
    return changes !== null && field in changes
  }

  toDTO(): Resolved<Plain<z.infer<TPublic>>, TReferences> {
    const fields = this.publicFields
    const shown = fields ? Object.fromEntries(Object.entries(this.current).filter(([field]) => fields.includes(field))) : this.current
    const shape = fields ? Object.fromEntries(Object.entries(this.schema.shape).filter(([field]) => fields.includes(field))) : this.schema.shape
    return structuredClone(shownOf(shown, shape, this.references)) as Resolved<Plain<z.infer<TPublic>>, TReferences>
  }

  get isDeleted(): boolean {
    return this.deletion !== 'none'
  }

  protected markAsDeleted(): void {
    if (!this.initial) {
      throw new NewEntityNotDeletable()
    }
    if (this.deletion !== 'none') {
      throw new EntityAlreadyDeleted()
    }
    this.deletion = 'pending'
  }

  protected trackEvent(event: EventRecord): void {
    this.domainEvents = [...this.domainEvents.filter(each => each.name !== event.name), event]
  }

  get [forRepository](): RepositoryAccess<Plain<z.infer<TSchema>>> {
    return {
      markPersisted: () => {
        this._version++
        this._isNew = false
        this.initial = structuredClone(this.current)
        this.changed = false
        if (this.deletion === 'pending') {
          this.deletion = 'saved'
        }
      },
      assertSavable: () => {
        if (this.rolledBack) {
          throw new SaveRolledBack(this.constructor.name, this.id)
        }
        if (this.hasPendingChanges || this.changed || this.domainEvents.length === 0) {
          return
        }
        throw new EventWithoutChange(this.constructor.name, this.id, this.domainEvents.map(event => event.name))
      },
      savedState: () => ({ version: this._version, isNew: this._isNew, initial: this.initial, deletion: this.deletion }),
      restoreSaved: (state: SavedState) => {
        this._version = state.version
        this._isNew = state.isNew
        this.initial = state.initial as Fields | null
        this.deletion = state.deletion
        this.rolledBack = true
      },
      storedFields: () => structuredClone(this.current) as Plain<z.infer<TSchema>>,
      takeEvents: () => {
        const events = this.domainEvents
        this.domainEvents = []
        if (!this.hasPendingChanges) {
          this.changed = false
        }
        return events
      },
    }
  }
}
