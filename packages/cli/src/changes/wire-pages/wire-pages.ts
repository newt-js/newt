import { default as ts }      from 'typescript'
// --------------------------------------------------------
import { contextScreens }     from '../../project/project'
import { addedImports }       from '../added-imports/added-imports'
import type { ChangeOutcome } from '../change-outcome'
import { UPDATED }            from '../change-outcome'
import { UP_TO_DATE }         from '../change-outcome'
import { notAsWritten }       from '../change-outcome'
import type { TextEdit }      from '../text-edits'
import { appliedEdits }       from '../text-edits'
import type { VirtualFiles }  from '../virtual-files/virtual-files'

/** Its context's file, and what registers its pages: `registerWsPages`, from `./pages/ws.pages`. */
export type WirePagesChange = { action: 'wire-pages', path: string, register: string, from: string }

/** Where a context's pages are, beside its file, as newt names it. */
const PAGES_LINE = 'const PAGES_FOLDER = join(import.meta.dir, \'pages\')'

/** The imports its wiring needs. */
const PAGES_IMPORTS = [
  'import { pagesAt } from \'@newt-js/core/http\'',
  'import { basecoat } from \'@newt-js/ui-basecoat\'',
  'import { join } from \'node:path\'',
]

const sourceOf = (code: string) => ts.createSourceFile('context.ts', code, ts.ScriptTarget.Latest, true)

/** The lines that give a context's base its pages, registered, for the context `context` is kept by. */
function pagesLines(context: string, authenticate: boolean, register: string): string[] {
  const given = context === 'context' ? 'context' : `context: ${context}`
  return [
    `const pages = await pagesAt(PAGES_FOLDER, ${context}.base.site.app, { ui: basecoat, ${given}${authenticate ? ', authenticate' : ''} })`,
    `${register}(pages)`,
    `${context}.base.pages = pages`,
  ]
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
 * Gives a context's base its pages, registered, in its open, once: before the `return <context>` that ends its `static
 * open`, with `const PAGES_FOLDER` after its `MIGRATIONS_FOLDER`, or above its class, and their imports. Nothing when it
 * gives them already, and registers them; when it gives them unregistered, it says what to write.
 */
export async function wirePages({ path, register, from }: WirePagesChange, files: VirtualFiles): Promise<ChangeOutcome> {
  const text = await files.read(path) ?? ''
  const screens = contextScreens(text)
  const imports = [...PAGES_IMPORTS, `import { ${register} } from '${from}'`]
  if (screens.pages) {
    return new RegExp(`\\b${register}\\(`).test(text) ? UP_TO_DATE
      : notAsWritten(`${path} gives its base pages that ${register} does not register: import { ${register} } from '${from}', and call ${register}(<the router pagesAt gave>) before its base is given it`)
  }
  const source = sourceOf(text)
  const found = openReturn(source)
  if (!found) {
    const lines = pagesLines('context', screens.authenticate, register).join('; ')
    return notAsWritten(`${path} has no static open that ends returning its context, so newt did not wire its pages: add ${imports.join('; ')}; ${PAGES_LINE}; and in its open, before it returns the context, ${lines}`)
  }
  const edits: TextEdit[] = []
  const pages = constIn(source, 'PAGES_FOLDER')
  if (pages) {
    const given = pages.declarationList.declarations.find(each => ts.isIdentifier(each.name) && each.name.text === 'PAGES_FOLDER')!.initializer
    if (!given || compact(given.getText(source)) !== compact('join(import.meta.dir, \'pages\')')) {
      return notAsWritten(`${path} has a PAGES_FOLDER of its own, so newt did not wire its pages: rename it, then run newt add page again; newt's is ${PAGES_LINE}`)
    }
  } else {
    const migrations = constIn(source, 'MIGRATIONS_FOLDER')
    const above = ts.getLeadingCommentRanges(text, found.declared.getFullStart())?.[0]?.pos ?? found.declared.getStart(source)
    edits.push(migrations ? { from: migrations.getEnd(), text: `\n${PAGES_LINE}` } : { from: above, text: `${PAGES_LINE}\n\n` })
  }
  const { returned } = found
  const lineStart = text.lastIndexOf('\n', returned.getStart(source) - 1) + 1
  const indent = text.slice(lineStart, returned.getStart(source))
  edits.push({ from: lineStart, text: pagesLines(returned.expression.text, screens.authenticate, register).map(line => `${indent}${line}\n`).join('') })
  await files.write(path, addedImports(appliedEdits(text, edits), imports))
  return UPDATED
}
