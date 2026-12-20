import type { ModuleNames } from '../../../names/names'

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
