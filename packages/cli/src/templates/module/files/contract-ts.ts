import type { ModuleNames } from '../../../names/module-names/module-names'
import { fitting }          from '../../fitted-call/fitted-call'

/** `export type <name> = <type>`, its type on a line of its own when it does not fit. */
const typeLine = (name: string, type: string) => fitting(`export type ${name} = ${type}`, `export type ${name} =\n  ${type}`)

/** What crosses a module: the DTO it gives, the input of each use case, each with its type under it, and how it is searched. */
export function contractTs({ folder, type }: ModuleNames): string {
  return `import { defineFilter, type DTO } from '@newt-js/core'
import { z } from 'zod'
import { ${type}Id } from './attributes/${folder}-id'
import { ${type}Fields } from './${folder}.fields'

${typeLine(`${type}DTO`, `DTO<typeof ${type}Fields>`)}

export const ${type}CreateInput = z.object({
  name: ${type}Fields.shape.name,
})
${typeLine(`${type}CreateInput`, `z.input<typeof ${type}CreateInput>`)}

export const ${type}Filter = defineFilter({
${fitting(`  id: { field: 'id', value: ${type}Id.schema(), ops: ['eq', 'in'] },`, `  id: {\n    field: 'id',\n    value: ${type}Id.schema(),\n    ops: ['eq', 'in'],\n  },`)}
  name: { field: 'name', value: z.string(), ops: ['eq', 'ieq', 'icontains'] },
}, { sort: ['name', 'createdAt'] })
${typeLine(`${type}Filter`, `z.input<typeof ${type}Filter.schema>`)}

${typeLine(`${type}Sort`, `z.input<typeof ${type}Filter.sortSchema>`)}
`
}
