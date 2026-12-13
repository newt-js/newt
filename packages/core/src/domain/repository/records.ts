import type { z }        from 'zod'
// --------------------------------------------------------
import type { Criteria } from '../criteria/criteria/criteria'
import type { DTO }      from '../value-objects/plain/plain'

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
