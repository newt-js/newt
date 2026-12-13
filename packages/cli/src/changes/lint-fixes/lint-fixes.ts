import { default as ts } from 'typescript'
// --------------------------------------------------------
import { spliced }       from '../text-edits'

type Kind = 'import' | 'export'
type Line = { kind: Kind, head: string, tail: string, path: string, name: string }

const SEPARATOR = '// --------------------------------------------------------'

function kindOf(statement: ts.Statement): Kind | null {
  if (ts.isImportDeclaration(statement)) return statement.importClause ? 'import' : null
  if (ts.isExportDeclaration(statement) && statement.moduleSpecifier) return 'export'
  return null
}

function linesOf(statement: ts.Statement, source: ts.SourceFile): Line[] | null {
  const kind = kindOf(statement)
  const specifier = (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) ? statement.moduleSpecifier! : null
  if (!kind || !specifier || !ts.isStringLiteral(specifier)) return null
  const path = specifier.text
  const tail = `from ${specifier.getText(source)}${source.text.slice(specifier.getEnd(), statement.getEnd()).replace(/;\s*$/, '')}`
  const line = (text: string, type: boolean): Line => {
    const name = text.replace(/^type\s+/, '')
    const typed = type || name !== text
    return { kind, head: `${kind}${typed ? ' type' : ''} { ${name} }`, tail, path, name }
  }
  if (ts.isExportDeclaration(statement)) {
    const clause = statement.exportClause
    if (!clause) return [{ kind, head: 'export *', tail, path, name: '*' }]
    if (!ts.isNamedExports(clause)) return null
    return clause.elements.map(element => line(element.getText(source), statement.isTypeOnly))
  }
  const clause = (statement as ts.ImportDeclaration).importClause!
  const bindings = clause.namedBindings
  if (bindings && ts.isNamespaceImport(bindings)) return null
  return [
    ...clause.name ? [line(`default as ${clause.name.text}`, clause.isTypeOnly)] : [],
    ...bindings ? bindings.elements.map(element => line(element.getText(source), clause.isTypeOnly)) : [],
  ]
}

function expectedText(lines: Line[]): string {
  const column = Math.max(...lines.map(line => line.head.length)) + 1
  return (['import', 'export'] as const)
    .flatMap(kind => {
      const ofKind = lines.filter(line => line.kind === kind).sort(importOrder)
      return [ofKind.filter(line => !line.path.startsWith('.')), ofKind.filter(line => line.path.startsWith('.'))]
    })
    .filter(group => group.length > 0)
    .map(group => group.map(line => line.head.padEnd(column) + line.tail).join('\n'))
    .join(`\n${SEPARATOR}\n`)
}

/** `text` with its imports and exports as newt's lint wants them; left as it is when the lint could not fix it either. */
function sortedImports(path: string, text: string): string {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const statements = [...source.statements]
  const indexes = statements.flatMap((statement, index) => kindOf(statement) === null ? [] : [index])
  if (indexes.length === 0) return text
  const region = statements.slice(indexes[0], indexes.at(-1)! + 1)
  const lines = region.map(statement => linesOf(statement, source))
  if (!lines.every(own => own !== null)) return text
  const start = region[0]!.getStart(source)
  const end = region.at(-1)!.getEnd()
  const comments = text.slice(start, end).split('\n').some(each => /^\s*\/[/*]/.test(each) && each.trim() !== SEPARATOR)
  return comments ? text : spliced(text, start, end, expectedText(lines.flat()))
}

type Named = { path: string, name: string }

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

function rank(path: string): [number, number, string] {
  if (!path.startsWith('.')) return [0, 0, path]
  const climbs = path.match(/^(\.\.\/)*/)![0].length / 3
  return [1, -climbs, path]
}

/** The order of newt's lint: packages, then local files, the farthest first, then by path and name. */
function importOrder(a: Named, b: Named): number {
  const [ga, ca, pa] = rank(a.path)
  const [gb, cb, pb] = rank(b.path)
  return ga - gb || ca - cb || byText(pa, pb) || byText(a.name, b.name)
}

function classesOf(node: ts.Node): ts.ClassLikeDeclaration[] {
  const own = ts.isClassLike(node) ? [node] : []
  return [...own, ...node.getChildren().flatMap(classesOf)]
}

/** `text` with a blank line inside each class of several lines, at each end, as newt's lint wants it. */
function paddedClasses(path: string, text: string): string {
  let edited = text
  const classes = classesOf(ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)).sort((a, b) => b.getEnd() - a.getEnd())
  for (const each of classes) {
    const open = each.members.pos
    const close = each.getEnd() - 1
    const body = edited.slice(open, close)
    const indent = /\n([ \t]*)$/.exec(body)?.[1]
    if (body.trim() === '' || !/^[ \t]*\n/.test(body) || indent === undefined) continue
    edited = spliced(edited, open, close, `\n\n${body.replace(/^(?:[ \t]*\n)+/, '').replace(/(?:\n[ \t]*)+$/, '')}\n\n${indent}`)
  }
  return edited
}

/** A .ts file newt wrote to as newt's lint wants it: its imports sorted and aligned, and its classes padded. */
export function linted(path: string, text: string): string {
  return paddedClasses(path, sortedImports(path, text))
}
