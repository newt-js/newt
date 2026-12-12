import type { ModuleNames } from '../../../names/module-names/module-names'

/** What a module's entity is: its fields and the rules of each, which the entity checks on every change. */
export function fieldsTs({ folder, type }: ModuleNames): string {
  return `import { z } from 'zod'
import { ${type}Id } from './attributes/${folder}-id'

export const ${type}Fields = z.object({
  id: ${type}Id.schema(),
  name: z.string().trim().min(1).max(100),
  createdAt: z.string(),
  updatedAt: z.string(),
})
`
}
