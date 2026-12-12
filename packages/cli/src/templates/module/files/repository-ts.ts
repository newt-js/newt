import type { ModuleNames } from '../../../names/module-names/module-names'
import { fitting }          from '../../fitted-call/fitted-call'

export function repositoryTs({ folder, type, table }: ModuleNames): string {
  const classHead = fitting(
    `export class ${type}_Repository extends Repository<${type}> {`,
    `export class ${type}_Repository\n  extends Repository<${type}> {`,
  )
  return `import { Repository, type ResolvedRow } from '@newt-js/core'
import type { ContextBase } from '@newt-js/core/application'
import { ${type} } from './${folder}'

${classHead}
  constructor(base: ContextBase) {
${fitting(`    super(base, base.database.records('${table}'), { scope: 'none' })`, `    super(\n      base,\n      base.database.records('${table}'),\n      { scope: 'none' },\n    )`)}
  }

  protected toEntity(
    row: ResolvedRow<${type}>,
  ): ${type} {
    return ${type}.fromDTO(row)
  }
}
`
}
