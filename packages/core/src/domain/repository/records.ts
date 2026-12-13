import type { z }          from 'zod'
// --------------------------------------------------------
import type { Criteria }   from '../criteria/criteria/criteria'
import { ValidationError } from '../errors/errors'
import type { DTO }        from '../value-objects/plain/plain'

export type StoredRow = { id: string, version: number }

/** The row an entity of this schema is kept in: its fields as JSON, and the version its saves count. */
export type Row<Schema extends z.ZodType> = DTO<Schema> & { version: number }

export type NewRow<Row extends StoredRow> = Omit<Row, 'version'>

export type RowCount<Row, K extends keyof Row> = Pick<Row, K> & { count: number }

export type FindOptions<Row> = {
  orderBy?: { field: keyof Row & string, direction?: 'asc' | 'desc' | undefined }[] | undefined
  limit?: number | undefined
}

export interface Records<Row extends StoredRow> {
  find(criteria?: Criteria<Row>, options?: FindOptions<Row>): Promise<Row[]>
  count(criteria?: Criteria<Row>): Promise<number>
  countBy<K extends keyof Row & string>(criteria: Criteria<Row> | undefined, fields: readonly K[]): Promise<RowCount<Row, K>[]>
  insert(row: NewRow<Row>): Promise<void>
  update(id: string, version: number, changes: Partial<NewRow<Row>>): Promise<void>
  delete(id: string, version: number): Promise<void>
  deleteMany(criteria: Criteria<Row>): Promise<number>
}

/** Whether a value holds, in a text or a key however deep, the NUL character or a lone surrogate: no database keeps them as given. */
export function holdsNul(value: unknown): boolean {
  if (typeof value === 'string') {
    return unstorable(value)
  }
  if (Array.isArray(value)) {
    return value.some(holdsNul)
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Uint8Array)) {
    return Object.entries(value).some(([key, each]) => unstorable(key) || holdsNul(each))
  }
  return false
}

function unstorable(text: string): boolean {
  return text.includes('\u0000') || !text.isWellFormed()
}

export class TextWithNul extends ValidationError {
  readonly code = 'text_with_nul'
  constructor() {
    super('A value holds the NUL character or a lone surrogate, which the database cannot keep in text')
  }
}
