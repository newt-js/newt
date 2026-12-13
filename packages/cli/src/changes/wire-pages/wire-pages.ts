import { default as ts }      from 'typescript'
// --------------------------------------------------------
import { addedImports }       from '../added-imports/added-imports'
import type { ChangeOutcome } from '../change-outcome'
import { UPDATED }            from '../change-outcome'
import { UP_TO_DATE }         from '../change-outcome'
import { notAsWritten }       from '../change-outcome'
import { firstIn }            from '../code-changes/code-changes'
import type { TextEdit }      from '../text-edits'
import { appliedEdits }       from '../text-edits'
import type { VirtualFiles }  from '../virtual-files/virtual-files'

export type WirePagesChange = { action: 'wire-pages', path: string }

/** Where a context's pages are, beside its file, as newt names it. */
export const PAGES_FOLDER = 'const PAGES = join(import.meta.dir, \'pages\')'

/** The imports its wiring needs. */
export const PAGES_IMPORTS = [
  'import { pagesAt } from \'@newt-js/core/http\'',
  'import { basecoat } from \'@newt-js/ui-basecoat\'',
  'import { join } from \'node:path\'',
]

const sourceOf = (code: string) => ts.createSourceFile('context.ts', code, ts.ScriptTarget.Latest, true)

/** An expression as it is, without what only types it: `x as const`, `x satisfies T`, `(x)`, `<T>x`. */
function unwrapped(node: ts.Expression): ts.Expression {
  let each = node
  while (ts.isAsExpression(each) || ts.isSatisfiesExpression(each) || ts.isParenthesizedExpression(each) || ts.isTypeAssertionExpression(each)) each = each.expression
  return each
}

const statementsOf = (node: ts.Node): readonly ts.Statement[] =>
  ts.isBlock(node) || ts.isSourceFile(node) || ts.isModuleBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node) ? node.statements : []

/** What the variable `name` starts as where `from` is, by its scope: the nearest block that declares it; none for a parameter. */
function startOf(name: string, from: ts.Node): ts.Expression | undefined {
  for (let node = from.parent; node as ts.Node | undefined; node = node.parent) {
    if (ts.isFunctionLike(node) && node.parameters.some(each => ts.isIdentifier(each.name) && each.name.text === name)) return undefined
    for (const statement of statementsOf(node)) {
      if (!ts.isVariableStatement(statement)) continue
      const found = statement.declarationList.declarations.find(each => ts.isIdentifier(each.name) && each.name.text === name)
      if (found) return found.initializer
    }
    if (ts.isSourceFile(node)) return undefined
  }
  return undefined
}

/** The object a call is given at `argument`: written in the call, or the one the variable it is given starts as. */
function objectGiven(call: ts.CallExpression, argument: number): ts.ObjectLiteralExpression | undefined {
  const given = call.arguments[argument] && unwrapped(call.arguments[argument])
  const object = given && ts.isIdentifier(given) ? startOf(given.text, call) : given
  const found = object && unwrapped(object)
  return found && ts.isObjectLiteralExpression(found) ? found : undefined
}

const isUndefined = (node: ts.Expression | undefined) => node !== undefined && ts.isIdentifier(unwrapped(node)) && (unwrapped(node) as ts.Identifier).text === 'undefined'

/** Whether an object names an app that is something: `app: undefined` is none. */
const namesApp = (object: ts.ObjectLiteralExpression | undefined) => (object?.properties ?? []).some(property => {
  const name = property.name
  if (!name || !(ts.isIdentifier(name) || ts.isStringLiteral(name)) || name.text !== 'app') return false
  return !(ts.isPropertyAssignment(property) && isUndefined(property.initializer))
})

const ASSIGNMENTS = new Set([ts.SyntaxKind.EqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken])

/** `base.pages`, or `<x>.base.pages`: a context's base's pages. */
const isBasePages = (node: ts.Expression) => ts.isPropertyAccessExpression(node) && node.name.text === 'pages'
  && ((ts.isIdentifier(node.expression) && node.expression.text === 'base') || (ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'base'))

/**
 * What a context's file says of its screens. `app`, when it is given an app: `ContextBase.open({ …, app })`, the object
 * written in the call or the one the variable it is given starts as, by its scope; or `super.open(platform, place, site,
 * app)`, as a context on newt's auth opens. `app: undefined` is none. What it cannot see by reading, a spread, an alias
 * of ContextBase, a computed key or an object made elsewhere, it leaves to runContexts, which refuses both as it starts.
 * `pages`, when it gives its base its pages: a call to `pagesAt(…)`, or `base.pages`/`<x>.base.pages` assigned.
 * `authenticate`, when it imports or declares one.
 */
export function contextScreens(code: string): { app: boolean, pages: boolean, authenticate: boolean } {
  const source = sourceOf(code)
  const app = firstIn(source, node => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== 'open') return undefined
    const { expression } = node.expression
    if (expression.kind === ts.SyntaxKind.SuperKeyword) return node.arguments.length >= 4 && !isUndefined(node.arguments[3]) ? true : undefined
    return ts.isIdentifier(expression) && expression.text === 'ContextBase' && namesApp(objectGiven(node, 0)) ? true : undefined
  }) ?? false
  const pages = firstIn(source, node => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'pagesAt') return true
    return ts.isBinaryExpression(node) && ASSIGNMENTS.has(node.operatorToken.kind) && isBasePages(node.left) ? true : undefined
  }) ?? false
  const authenticate = firstIn(source, node => (ts.isImportSpecifier(node) || ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node))
    && node.name !== undefined && ts.isIdentifier(node.name) && node.name.text === 'authenticate' ? true : undefined) ?? false
  return { app, pages, authenticate }
}

/** The line that gives a context's base its pages, for the context `context` is kept by. */
export function pagesLine(context: string, authenticate: boolean): string {
  const given = context === 'context' ? 'context' : `context: ${context}`
  return `${context}.base.pages = await pagesAt(PAGES, ${context}.base.site.app, { ui: basecoat, ${given}${authenticate ? ', authenticate' : ''} })`
}

/** A top-level `const <name> = …` of a file. */
const constIn = (source: ts.SourceFile, name: string) => source.statements.find((statement): statement is ts.VariableStatement =>
  ts.isVariableStatement(statement) && statement.declarationList.declarations.some(each => ts.isIdentifier(each.name) && each.name.text === name))

const compact = (code: string) => code.replace(/\s+/g, '').replaceAll('"', '\'')

/** The class with a `static open` whose last statement returns what it kept the context in: that statement, and the class. */
function openReturn(source: ts.SourceFile): { returned: ts.ReturnStatement & { expression: ts.Identifier }, declared: ts.ClassDeclaration } | undefined {
  for (const declared of source.statements.filter(ts.isClassDeclaration)) {
    const open = declared.members.find((each): each is ts.MethodDeclaration => ts.isMethodDeclaration(each) && ts.isIdentifier(each.name)
      && each.name.text === 'open' && (ts.getCombinedModifierFlags(each) & ts.ModifierFlags.Static) !== 0)
    const last = open?.body?.statements.at(-1)
    if (last && ts.isReturnStatement(last) && last.expression && ts.isIdentifier(last.expression)) {
      return { returned: last as ts.ReturnStatement & { expression: ts.Identifier }, declared }
    }
  }
  return undefined
}

/**
 * Gives a context's base its pages, in its open, once: before the `return <context>` that ends its `static open`, with
 * `const PAGES` after its `MIGRATIONS_FOLDER`, or above its class, and their imports. Nothing when it gives them already.
 */
export async function wirePages({ path }: WirePagesChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const text = await files.read(path) ?? ''
  const screens = contextScreens(text)
  if (screens.pages) return UP_TO_DATE
  const source = sourceOf(text)
  const found = openReturn(source)
  if (!found) {
    const line = pagesLine('context', screens.authenticate)
    return notAsWritten(`${path} has no static open that ends returning its context, so newt did not wire its pages: add ${PAGES_IMPORTS.join('; ')}; ${PAGES_FOLDER}; and in its open, before it returns the context, ${line}`)
  }
  const edits: TextEdit[] = []
  const pages = constIn(source, 'PAGES')
  if (pages) {
    const given = pages.declarationList.declarations.find(each => ts.isIdentifier(each.name) && each.name.text === 'PAGES')!.initializer
    if (!given || compact(given.getText(source)) !== compact('join(import.meta.dir, \'pages\')')) {
      return notAsWritten(`${path} has a PAGES of its own, so newt did not wire its pages: rename it, then run newt add page again; newt's is ${PAGES_FOLDER}`)
    }
  } else {
    const migrations = constIn(source, 'MIGRATIONS_FOLDER')
    const above = ts.getLeadingCommentRanges(text, found.declared.getFullStart())?.[0]?.pos ?? found.declared.getStart(source)
    edits.push(migrations ? { from: migrations.getEnd(), text: `\n${PAGES_FOLDER}` } : { from: above, text: `${PAGES_FOLDER}\n\n` })
  }
  const { returned } = found
  const lineStart = text.lastIndexOf('\n', returned.getStart(source) - 1) + 1
  const indent = text.slice(lineStart, returned.getStart(source))
  edits.push({ from: lineStart, text: `${indent}${pagesLine(returned.expression.text, screens.authenticate)}\n` })
  await files.write(path, addedImports(appliedEdits(text, edits), PAGES_IMPORTS))
  return UPDATED
}
