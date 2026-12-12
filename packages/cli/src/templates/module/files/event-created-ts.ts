import type { ModuleNames } from '../../../names/module-names/module-names'

export function eventCreatedTs({ folder, name, type }: ModuleNames): string {
  return `import { DomainEvent } from '@newt-js/core'
import { ${type}Fields } from '../${folder}.fields'

export class ${type}_Created extends DomainEvent<typeof ${type}Fields> {
  static readonly eventName = '${name}.created'
  static readonly schema = ${type}Fields
}
`
}
