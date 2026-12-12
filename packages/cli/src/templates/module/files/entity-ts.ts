import type { ModuleNames } from '../../../names/module-names/module-names'
import { fittedCall }       from '../../fitted-call/fitted-call'
import { fitting }          from '../../fitted-call/fitted-call'

export function entityTs({ folder, module, type }: ModuleNames): string {
  return `import { Entity, type EntityInput } from '@newt-js/core'
import type { z } from 'zod'
import { ${type}_Created } from './events/${folder}-created'
import type { ${type}DTO } from './${folder}.contract'
import { ${type}Fields } from './${folder}.fields'

${fitting(`export class ${type} extends Entity<typeof ${type}Fields> {`, `export class ${type}\n  extends Entity<typeof ${type}Fields> {`)}
${fitting(`  private constructor(input: EntityInput<z.input<typeof ${type}Fields>>, isNew: boolean) {`, `  private constructor(\n    input: EntityInput<z.input<typeof ${type}Fields>>,\n    isNew: boolean,\n  ) {`)}
    super(${type}Fields, input, isNew)
  }

${fitting(`  static fromDTO(dto: ${type}DTO & { version: number }): ${type} {`, `  static fromDTO(\n    dto: ${type}DTO & { version: number },\n  ): ${type} {`)}
    return new ${type}(dto, false)
  }

${fitting(`  static create(props: { name: string }): ${type} {`, `  static create(\n    props: { name: string },\n  ): ${type} {`)}
${fitting(`    const ${module} = new ${type}(props, true)`, `    const ${module} =\n      new ${type}(props, true)`)}
${fitting(`    ${module}.trackEvent(new ${type}_Created(${module}.data))`, `${fittedCall('    ', `const created = new ${type}_Created`, [`${module}.data`])}\n    ${module}.trackEvent(created)`)}
    return ${module}
  }
}
`
}
