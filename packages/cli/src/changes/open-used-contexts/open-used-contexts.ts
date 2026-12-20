import { default as ts }      from 'typescript'
// --------------------------------------------------------
import { addedImports }       from '../added-imports/added-imports'
import type { ChangeOutcome } from '../change-outcome'
import { UPDATED }            from '../change-outcome'
import { UP_TO_DATE }         from '../change-outcome'
import { notAsWritten }       from '../change-outcome'
import { spliced }            from '../text-edits'
import type { VirtualFiles }  from '../virtual-files/virtual-files'

export type UsedContext = { type: string, camel: string, folder: string, uses: string[] }

export type OpenUsedContextsChange = { action: 'open-used-contexts', path: string, context: string, opened: UsedContext[], uses: string[], imports: string[] }

const MAX = 80

const IMPORTS = [
  "import { Platform } from '@newt-js/core/application'",
  "import type { ContextToRun } from '@newt-js/core/http'",
]

const USED = 'let used: ContextToRun[]'

const CLOSE_USED = 'for (const each of used.toReversed()) {\n    await each.close()\n  }'

function callLines(indent: string, head: string, args: string[], properties: string[]): string[] {
  const object = properties.length === 0 ? [] : properties.map(each => `${indent}  ${each},`)
  const opening = `${indent}${head}(${args.join(', ')}${properties.length === 0 ? ')' : ', {'}`
  if (opening.length <= MAX) return properties.length === 0 ? [opening] : [opening, ...object, `${indent}})`]
  const inner = properties.length === 0 ? [] : [`${indent}  {`, ...object.map(each => `  ${each}`), `${indent}  },`]
  return [`${indent}${head}(`, ...args.map(each => `${indent}  ${each},`), ...inner, `${indent})`]
}

function openingLines(indent: string, opened: UsedContext[]): string[] {
  return [
    `${indent}const platform = new Platform()`,
    ...opened.flatMap(each => callLines(indent, `const ${each.camel} = await ${each.type}_Context.open`, ['platform', "'memory'"], each.uses)),
    `${indent}used = [${opened.map(each => each.camel).join(', ')}]`,
  ]
}

function isOpening(statement: ts.Statement, source: ts.SourceFile): boolean {
  const text = statement.getText(source)
  return text.startsWith('const platform = new Platform()') || /^const \w+ = await \w+_Context\.open\(/.test(text) || text.startsWith('used = [')
}

function callOf(statement: ts.Statement, callee: string): ts.CallExpression | undefined {
  if (!ts.isExpressionStatement(statement)) return undefined
  const expression = ts.isBinaryExpression(statement.expression) ? statement.expression.right : statement.expression
  return ts.isCallExpression(expression) && expression.expression.getText() === callee ? expression : undefined
}

const hookBody = (source: ts.SourceFile, hook: string) => ts.forEachChild(source, statement => {
  const call = ts.isExpressionStatement(statement) ? statement.expression : undefined
  const [body] = call && ts.isCallExpression(call) && call.expression.getText(source) === hook ? call.arguments : []
  return body && ts.isArrowFunction(body) ? body : undefined
})

function closingUsed(text: string): string {
  const source = ts.createSourceFile('test.ts', text, ts.ScriptTarget.Latest, true)
  const after = hookBody(source, 'afterEach')
  if (!after || after.getText(source).includes('used.toReversed()')) return text
  const body = after.body
  if (!ts.isBlock(body)) return spliced(text, after.getStart(source), after.getEnd(), `async () => {\n  await ${body.getText(source)}\n  ${CLOSE_USED}\n}`)
  const closing = body.statements.find(each => each.getText(source).includes('context.close()')) ?? body.statements.at(-1)
  const at = closing ? closing.getEnd() : body.getStart(source) + 1
  return spliced(text, at, at, `\n  ${CLOSE_USED}`)
}

export async function openUsedContexts(change: OpenUsedContextsChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const { path, context, opened, uses } = change
  const text = await files.read(path)
  const source = ts.createSourceFile(path, text ?? '', ts.ScriptTarget.Latest, true)
  const before = hookBody(source, 'beforeEach')
  const statements = before && ts.isBlock(before.body) ? [...before.body.statements] : []
  const initializing = statements.findIndex(each => callOf(each, `${context}_Context.initialize`))
  const signing = statements.findIndex(each => callOf(each, 'router.authenticateWith'))
  const between = statements.slice(signing + 1, initializing)
  if (text === null || initializing === -1 || signing === -1 || !between.every(each => isOpening(each, source))) return notAsWritten(`${path} is not as newt wrote it, so newt did not change it: open ${opened.map(each => each.camel).join(', ')} in its beforeEach, and initialize ${context}_Context with ${uses.join(', ')}`)
  const initialize = statements[initializing]!
  const call = callOf(initialize, `${context}_Context.initialize`)!
  const indent = /[ \t]*$/.exec(text.slice(0, initialize.getStart(source)))![0]
  const assigned = initialize.getText(source).slice(0, call.getStart(source) - initialize.getStart(source))
  const args = call.arguments.slice(0, 1).map(each => each.getText(source))
  const lines = [
    ...openingLines(indent, opened),
    ...callLines(indent, `${assigned}${context}_Context.initialize`, args, uses),
  ]
  const start = between[0]?.getStart(source) ?? initialize.getStart(source)
  let edited = spliced(text, start - indent.length, initialize.getEnd(), lines.join('\n'))
  if (!edited.includes(USED)) edited = edited.replace(/^let context: TestContext\n/m, match => `${match}${USED}\n`)
  edited = closingUsed(edited)
  edited = addedImports(edited, [...IMPORTS, ...change.imports])
  if (edited === text) return UP_TO_DATE
  await files.write(path, edited)
  return UPDATED
}
