import type { ValueObject } from '../value-objects/value-object/value-object'

export type EntityInput<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt'> & { id?: string | ValueObject<string>, createdAt?: string, updatedAt?: string, version?: number }
