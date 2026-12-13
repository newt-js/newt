import { isDeepStrictEqual }          from 'node:util'
import { ZodError }                   from 'zod'
import { z }                          from 'zod'
// --------------------------------------------------------
import { now as clockNow }            from '../../clock/clock'
import type { EventRecord }           from '../../events/event/event-record'
import type { References }            from '../../module/resolve-reference/resolve-reference'
import type { Resolved }              from '../../module/resolve-reference/resolve-reference'
import type { Plain }                 from '../../value-objects/plain/plain'
import { plain }                      from '../../value-objects/plain/plain'
import { uuidV7 }                     from '../../value-objects/uuid/uuid-v7/uuid-v7'
import type { ValueObject }           from '../../value-objects/value-object/value-object'
import { DeletedEntityNotChangeable } from '../entity-error/entity-error'
import { EntityAlreadyDeleted }       from '../entity-error/entity-error'
import { EventWithoutChange }         from '../entity-error/entity-error'
import { InvalidEntity }              from '../entity-error/entity-error'
import { NewEntityNotDeletable }      from '../entity-error/entity-error'
import { SaveRolledBack }             from '../entity-error/entity-error'
import { UnknownEntityField }         from '../entity-error/entity-error'

export type EntityInput<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & { id?: string | ValueObject<string>, createdAt?: string, updatedAt?: string, version?: number }

export type EntitySchema = z.ZodObject<z.ZodRawShape & { id: z.ZodType<string | ValueObject<string>>, createdAt: z.ZodType<string>, updatedAt: z.ZodType<string> }>

/** The key of what an entity opens to its repository alone: its stored fields, its events, and how a save went. */
export const forRepository = Symbol('entity, for its repository')

type Fields = Record<string, unknown>

/** What a save may roll an entity back to. */
type SavedState = {
  readonly version: number
  readonly isNew: boolean
  readonly initial: unknown
  readonly deletion: 'none' | 'pending' | 'saved'
}

/** The fields a row has that an entity does not keep unless its schema names them. */
const FRAMEWORK_FIELDS = ['version', 'deletedAt']

/** The fields newt stamps on every entity. */
const TIMESTAMP_FIELDS = ['createdAt', 'updatedAt']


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
    this.publicFields = checkSchema(new.target.name, schema, publicSchema)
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

  get [forRepository](): {
    assertSavable(): void
    markPersisted(): void
    savedState(): SavedState
    restoreSaved(state: SavedState): void
    storedFields(): Plain<z.infer<TSchema>>
    takeEvents(): EventRecord[]
  } {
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

const checked = new WeakMap<EntitySchema, WeakMap<EntitySchema, string[] | undefined>>()

/**
 * Checks once that a schema names its timestamps and drops the fields it does not name, and that its public schema shows
 * some of its fields, never others; gives those fields, none without a public schema.
 */
function checkSchema(entity: string, schema: EntitySchema, publicSchema?: EntitySchema): string[] | undefined {
  const shown = publicSchema ?? schema
  const known = checked.get(schema)
  if (known?.has(shown)) {
    return known.get(shown)
  }
  const unnamed = TIMESTAMP_FIELDS.find(field => !Object.hasOwn(schema.shape, field))
  if (unnamed) {
    throw new Error(`${entity}'s schema does not name ${unnamed}: newt stamps it on every entity, and one read back would lose it. Add ${unnamed}: z.string() to it`)
  }
  const catchall = schema.def.catchall
  if (catchall !== undefined && catchall._zod.def.type !== 'never') {
    throw new Error(`${entity}'s schema keeps fields it does not name (z.looseObject, .catchall, .passthrough): a row's other columns would end up in the entity. Make it a z.object, which drops them, or a z.strictObject`)
  }
  let publicFields: string[] | undefined
  if (publicSchema && publicSchema !== schema) {
    publicFields = Object.keys(publicSchema.shape)
    const unknown = publicFields.find(field => !Object.hasOwn(schema.shape, field))
    if (unknown) {
      throw new Error(`${entity}'s public schema has '${unknown}', which its schema does not: it shows some of its fields, never others`)
    }
  }
  checked.set(schema, (known ?? new WeakMap()).set(shown, publicFields))
  return publicFields
}

/** A field that may be left out, but not null: read back as null, it is left out. */
function optionalOnly(field: z.ZodType | undefined): boolean {
  return field !== undefined && field.safeParse(undefined).success && !field.safeParse(null).success
}

type Shape = Readonly<Record<string, unknown>>
type Def = { type: string, innerType?: unknown, element?: unknown, shape?: Shape }

/** The entities an entity references, by the path of the field that keeps their id (`customerId`, `lines.productId`), and by id. */
type EntityReferences = Map<string, Map<string, { id: string }>>

const WRAPPERS = new Set(['optional', 'nullable', 'default', 'prefault', 'readonly', 'nonoptional', 'catch'])

function defOf(type: unknown): Def {
  return (type as unknown as { _zod: { def: Def } })._zod.def
}

function unwrapped(type: unknown): unknown {
  let current = type
  for (let def = defOf(current); WRAPPERS.has(def.type) && def.innerType; def = defOf(current)) {
    current = def.innerType
  }
  return current
}

/** The shape of each item of a field that holds a list of objects, as an order's `lines`. */
function itemShapeOf(type: unknown): Shape | undefined {
  const list = defOf(unwrapped(type))
  if (list.type !== 'array' || !list.element) return undefined
  const item = defOf(unwrapped(list.element))
  return item.type === 'object' ? item.shape : undefined
}

/** The `<name>Id` fields of a shape that may take the entity they name, `<name>`: those whose `<name>` the shape does not keep. */
function referenceFields(shape: Shape): [field: string, name: string][] {
  return Object.keys(shape)
    .filter(field => field !== 'id' && field.endsWith('Id'))
    .map(field => [field, field.slice(0, -'Id'.length)] as [string, string])
    .filter(([, name]) => name !== '' && !Object.hasOwn(shape, name))
}

/**
 * What an entity keeps of what it is given: each referenced entity, `customer`, becomes its id, `customerId`, and is
 * kept apart in `references`, the field's path registered even when it is `null`. A field given as an id is kept as
 * it comes.
 */
function keptOf(input: Fields, shape: Shape, references: EntityReferences, path = ''): Fields {
  const kept: Fields = { ...input }
  for (const [field, name] of referenceFields(shape)) {
    if (!Object.hasOwn(kept, name) || Object.hasOwn(kept, field)) continue
    const entity = kept[name] as { id: string } | null | undefined
    delete kept[name]
    const at = `${path}${field}`
    const known = references.get(at) ?? new Map<string, { id: string }>()
    references.set(at, known)
    if (entity === undefined) continue
    kept[field] = entity === null ? null : entity.id
    if (entity !== null) known.set(entity.id, entity)
  }
  for (const [field, type] of Object.entries(shape)) {
    const item = itemShapeOf(type)
    const list = kept[field]
    if (item && Array.isArray(list)) {
      kept[field] = list.map(each => keptOf(each as Fields, item, references, `${path}${field}.`))
    }
  }
  return kept
}

/** What an entity shows: in place of each id whose path it was given entities for, `customerId`, the entity, `customer`. */
function shownOf(data: Fields, shape: Shape, references: EntityReferences, path = ''): Fields {
  const shown: Fields = { ...data }
  for (const [field, name] of referenceFields(shape)) {
    const known = references.get(`${path}${field}`)
    if (!known) continue
    const id = shown[field] as string | null | undefined
    delete shown[field]
    if (id === null || id === undefined) {
      shown[name] = null
      continue
    }
    const entity = known.get(id)
    if (!entity) {
      throw new Error(`${path}${field} ${id} was never given its entity: an entity takes ${name}, never its id alone`)
    }
    shown[name] = entity
  }
  for (const [field, type] of Object.entries(shape)) {
    const item = itemShapeOf(type)
    const list = shown[field]
    if (item && Array.isArray(list)) {
      shown[field] = list.map(each => shownOf(each as Fields, item, references, `${path}${field}.`))
    }
  }
  return shown
}
