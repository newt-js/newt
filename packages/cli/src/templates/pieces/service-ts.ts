import type { ModuleNames } from '../../names/names'
import type { PieceNames }  from '../../names/names'

export function serviceTs(module: ModuleNames, service: PieceNames, hasDTO: boolean): string {
  const type = hasDTO ? `${module.type}DTO` : 'unknown'
  const imports = hasDTO ? `import type { ${module.type}DTO } from '../${module.folder}.contract'\n\n` : ''
  return `${imports}export function ${service.camel}(${module.module}: ${type}): ${type} {
  return ${module.module}
}
`
}
