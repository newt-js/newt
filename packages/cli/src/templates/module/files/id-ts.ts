import type { ModuleNames } from '../../../names/module-names/module-names'

export function idTs({ type }: ModuleNames): string {
  return `import { Uuid } from '@newt-js/core'

export class ${type}Id extends Uuid {

  declare private readonly is${type}Id: true

}
`
}
