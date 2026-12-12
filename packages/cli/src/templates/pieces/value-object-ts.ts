import type { ModuleNames } from '../../names/module-names/module-names'
import type { PieceNames }  from '../../names/piece-names/piece-names'
import { fittedCall }       from '../fitted-call/fitted-call'
import { fitting }          from '../fitted-call/fitted-call'

/** A value object of a module: a text its rules check, the error it throws for anything else, and its logic. */
export function valueObjectTs(value: PieceNames): string {
  return `import { Text } from '@newt-js/core'
import { z } from 'zod'
import { Invalid${value.type} } from '../errors/invalid-${value.folder}'

export class ${value.type} extends Text {

  declare private readonly is${value.type}: true

${fitting(`  static override readonly rules = z.string().trim().min(1).max(100)`, `  static override readonly rules =\n    z.string().trim().min(1).max(100)`)}

${fitting(`  static override invalid(value: unknown): Invalid${value.type} {`, `  static override invalid(\n    value: unknown,\n  ): Invalid${value.type} {`)}
${fitting(`    return new Invalid${value.type}(String(value))`, `    return new Invalid${value.type}(\n      String(value),\n    )`)}
  }

}
`
}

/** The id of another module's entity, which a module keeps: a class of its own, whose value that module's use cases take. */
export function foreignIdTs(value: PieceNames): string {
  return `import { Uuid } from '@newt-js/core'

export class ${value.type} extends Uuid {

  declare private readonly is${value.type}: true

}
`
}

export function invalidValueTs(module: ModuleNames, value: PieceNames): string {
  const code = `'${module.name}.invalid_${value.folder.replaceAll('-', '_')}'`
  const message = `\`'\${value}' is not a valid ${value.words}\``
  return `import { ValidationError } from '@newt-js/core'

${fitting(`export class Invalid${value.type} extends ValidationError<{ value: string }> {`, `export class Invalid${value.type}\n  extends ValidationError<{ value: string }> {`)}
${fitting(`  readonly code = ${code}`, `  readonly code =\n    ${code}`)}

  constructor(value: string) {
${fittedCall('    ', 'super', [message, '{ value }'])}
  }
}
`
}

export function valueObjectTestTs(value: PieceNames): string {
  return `import { expect, test } from 'bun:test'
import { Invalid${value.type} } from '../errors/invalid-${value.folder}'
import { ${value.type} } from './${value.folder}'

test('a ${value.words}, as it is kept', () => {
  expect(new ${value.type}(' A-1 ').value).toBe('A-1')
})

test('refuses what is not a ${value.words}', () => {
${fitting(`  expect(() => new ${value.type}('  ')).toThrow(Invalid${value.type})`, `  const invalid = () => new ${value.type}('  ')\n  expect(invalid).toThrow(Invalid${value.type})`)}
})
`
}
