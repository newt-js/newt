import { constructorParametersDownlevelTransform } from '@angular/compiler-cli/private/tooling'
import { default as ts }                           from 'typescript'
// --------------------------------------------------------
import { nova }                                    from './nova'

const OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  experimentalDecorators: true,
  useDefineForClassFields: false,
  inlineSourceMap: true,
  inlineSources: true,
  noLib: true,
  noResolve: true,
}

/**
 * A file in the JavaScript Angular's JIT reads: its decorators kept as metadata, its signal inputs and queries declared,
 * and its style markers in nova's classes.
 */
export function compile(path: string, source: string): string {
  const file = ts.createSourceFile(path, source, OPTIONS.target!, true)
  const host = ts.createCompilerHost(OPTIONS)
  host.getSourceFile = name => (name === path ? file : undefined)
  const program = ts.createProgram([path], OPTIONS, host)
  let output = ''
  program.emit(file, (name, text) => { if (name.endsWith('.js')) output = text }, undefined, false, {
    before: [nova, constructorParametersDownlevelTransform(program)],
  })
  return output
}
