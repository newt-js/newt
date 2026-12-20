import type { ModuleNames } from '../../names/names'
import type { PieceNames }  from '../../names/names'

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
