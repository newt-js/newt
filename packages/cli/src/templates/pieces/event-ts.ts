import type { ModuleNames } from '../../names/module-names/module-names'
import type { PieceNames }  from '../../names/piece-names/piece-names'

/** An event of a module: its class says its name and the schema of its payload, its entity's fields when the module has the fields newt writes. */
export function eventTs(module: ModuleNames, event: PieceNames, hasFields: boolean): string {
  const schema = hasFields ? `${module.type}Fields` : `${module.type}${event.type}Schema`
  const imports = hasFields ? `import { ${module.type}Fields } from '../${module.folder}.fields'` : "import { z } from 'zod'"
  const declared = hasFields ? '' : `\nconst ${schema} = z.object({ id: z.string() })\n`
  return `import { DomainEvent } from '@newt-js/core'
${imports}
${declared}
export class ${module.type}_${event.type} extends DomainEvent<typeof ${schema}> {

  static readonly eventName = '${module.name}.${event.camel}'
  static readonly schema = ${schema}

}
`
}
