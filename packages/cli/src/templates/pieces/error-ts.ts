import type { ModuleNames } from '../../names/names'
import type { PieceNames }  from '../../names/names'

export const ERROR_KINDS = {
  'validation': 'ValidationError',
  'unauthorized': 'UnauthorizedError',
  'forbidden': 'ForbiddenError',
  'not-found': 'NotFoundError',
  'conflict': 'ConflictError',
} as const

export type ErrorKind = keyof typeof ERROR_KINDS

/** The code of an error of a module: `sales[order].already_paid` for order-already-paid or already-paid. */
export function errorCode(module: ModuleNames, error: PieceNames): string {
  const own = error.folder.startsWith(`${module.folder}-`) ? error.folder.slice(module.folder.length + 1) : error.folder
  return `${module.name}.${own.replaceAll('-', '_')}`
}

/** An error of a module, of a kind HTTP answers by its status, with a code of the module's: `sales[order].already_paid`. */
export function errorTs(module: ModuleNames, error: PieceNames, kind: ErrorKind): string {
  const base = ERROR_KINDS[kind]
  const message = error.words[0]!.toUpperCase() + error.words.slice(1)
  return `import { ${base} } from '@newt-js/core'

export class ${error.type} extends ${base} {
  readonly code = '${errorCode(module, error)}'

  constructor() {
    super('${message}')
  }
}
`
}
