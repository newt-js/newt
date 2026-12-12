import type { z }   from 'zod'
// --------------------------------------------------------
import type { DTO } from '../../value-objects/plain/plain'

/** The row an entity of this schema is kept in: its fields as JSON, and the version its saves count. */
export type Row<Schema extends z.ZodType> = DTO<Schema> & { version: number }
