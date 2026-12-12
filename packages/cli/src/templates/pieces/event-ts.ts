import type { ModuleNames } from '../../names/module-names/module-names'
import type { PieceNames }  from '../../names/piece-names/piece-names'

/** An event of a module: its class says its name and the schema of its payload, its entity's DTO when the module has the schema newt writes. */
export function eventTs(module: ModuleNames, event: PieceNames, hasSchema: boolean): string {
  const schema = hasSchema ? `${module.type}Schema` : `${module.type}${event.type}Schema`
  const imports = hasSchema ? `import { ${module.type}Schema } from '../${module.folder}.schema'` : "import { z } from 'zod'"
  const declared = hasSchema ? '' : `\nconst ${schema} = z.object({ id: z.string() })\n`
  return `import { DomainEvent } from '@newt-js/core'
${imports}
${declared}
export class ${module.type}_${event.type} extends DomainEvent<typeof ${schema}> {

  static readonly eventName = '${module.name}.${event.camel}'
  static readonly schema = ${schema}

}
`
}
