import { z }                from 'zod'
// --------------------------------------------------------
import type { ValueObject } from '../value-objects/value-object/value-object'

export type EntitySchema = z.ZodObject<z.ZodRawShape & { id: z.ZodType<string | ValueObject<string>>, createdAt: z.ZodType<string>, updatedAt: z.ZodType<string> }>
