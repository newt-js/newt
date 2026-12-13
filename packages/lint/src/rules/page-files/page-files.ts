import { TSESLint }   from '@typescript-eslint/utils'
import { TSESTree }   from '@typescript-eslint/utils'
import { dirname }    from 'node:path'
import { resolve }    from 'node:path'
// --------------------------------------------------------
import { camelCase }  from '../../paths/paths'
import { pascalCase } from '../../paths/paths'
import { slashed }    from '../../paths/paths'

type MessageId = 'name' | 'kind' | 'components' | 'oneAction' | 'oneRegion' | 'actionFile' | 'regionFile' | 'piece' | 'imports' | 'jsxSource'

/** A name as files are named: `create-contact`. */
const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

/** A folder of pages: `contacts`, or a parameter of the path, `[id]`. */
const FOLDER = /^([a-z][a-z0-9]*(-[a-z0-9]+)*|\[[a-z][A-Za-z0-9]*\])$/

/** The kinds of a page's files, by their ending: what `pagesAt` reads, and the pieces a page is made of. */
const KINDS = ['region.tsx', 'action.ts', 'dialog.tsx', 'form.tsx', 'tsx', 'ts'] as const

/** The files `pagesAt` reads by their whole name, in any folder of pages. */
const NAMED = new Set(['page.tsx', 'layout.tsx', 'guard.ts', 'pages.gen.ts'])

/** What every .tsx of pages starts with: its JSX is HTML, @newt-js/html's, whatever JSX the backend's other .tsx are. */
const JSX_PRAGMA = '/** @jsxImportSource @newt-js/html */'

/** Where a file is among a context's pages: the folder of its pages, and its path inside it. */
function placeOf(file: string): { root: string, inside: string } | null {
  const found = /^(.*\/contexts\/[^/]+\/pages)\/(.+)$/.exec(file)
  return found ? { root: found[1]!, inside: found[2]! } : null
}

/** What a file of pages is, for what it may import: a context's own component, a block, a layout, or a page's. */
function areaOf(inside: string): 'ui' | 'blocks' | 'layouts' | 'page' {
  if (inside.startsWith('components/ui/')) return 'ui'
  if (inside.startsWith('components/blocks/')) return 'blocks'
  if (inside.startsWith('components/layouts/')) return 'layouts'
  return 'page'
}

/** What each area may import from the pages: what is below it, never what is above it nor beside it. */
const MAY_IMPORT: Record<ReturnType<typeof areaOf>, Array<ReturnType<typeof areaOf>>> = {
  ui: ['ui'],
  blocks: ['ui', 'blocks'],
  layouts: ['ui', 'blocks', 'layouts'],
  page: ['ui', 'blocks', 'layouts'],
}

/** Every call to `callee(…)` in a file, exported or not, with the name it is kept by, if any. */
function madeBy(program: TSESTree.Program, callee: string): Array<{ node: TSESTree.CallExpression, name: string | null, first: TSESTree.Node | undefined }> {
  const found: Array<{ node: TSESTree.CallExpression, name: string | null, first: TSESTree.Node | undefined }> = []
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      node.forEach(visit)
      return
    }
    if (typeof node !== 'object' || node === null || !('type' in node)) return
    const each = node as TSESTree.Node
    if (each.type === 'CallExpression' && each.callee.type === 'Identifier' && each.callee.name === callee) {
      const { parent } = each
      const name = parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier' ? parent.id.name : null
      found.push({ node: each, name, first: each.arguments[0] as TSESTree.Node | undefined })
    }
    for (const [key, value] of Object.entries(each)) {
      if (key !== 'parent') visit(value)
    }
  }
  visit(program.body)
  return found
}

/** The names a file exports, functions and constants. */
function exportedNames(program: TSESTree.Program): string[] {
  return program.body.flatMap(statement => {
    if (statement.type !== 'ExportNamedDeclaration') return []
    const { declaration } = statement
    // export { extra }: by the name it is exported with, and only if it is its own.
    if (declaration === null) return statement.specifiers.flatMap(each => each.local.type === 'Identifier' && each.exported.type === 'Identifier' && each.local.name === each.exported.name ? [each.local.name] : [])
    if (declaration?.type === 'FunctionDeclaration' && declaration.id) return [declaration.id.name]
    if (declaration?.type === 'VariableDeclaration') return declaration.declarations.flatMap(each => each.id.type === 'Identifier' ? [each.id.name] : [])
    return []
  })
}

/**
 * A context's pages are found by their names: whoever opens a folder knows what each file is, and an agent writes the
 * next one as the last. `page.tsx`, `layout.tsx` and `guard.ts`, as pagesAt reads them; one action a `*.action.ts`,
 * named as its file; one region a `*.region.tsx`, named as its file; a `*.dialog.tsx` its `…Dialog`, a `*.form.tsx` its
 * `…Form`; and a page's own pieces, `*.tsx`. What more than one page uses is in `components/`: `ui/<name>/<name>.tsx`,
 * the context's own components, with their styles; `blocks/`, made of the kit and of those; `layouts/`. Each imports
 * what is below it, never what is above nor beside: a page, no other page's files. Each `.tsx` starts saying its JSX
 * is `@newt-js/html`'s, so a backend whose other contexts have a React app compiles both.
 */
export const pageFiles: TSESLint.RuleModule<MessageId> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: { description: 'A context\'s pages are found by their names, each imports only what is below it, and each .tsx says its JSX is @newt-js/html\'s.' },
    messages: {
      name: '{{name}}: the files and folders of pages are named in kebab-case, a folder of a parameter as [id].',
      kind: '{{file}} is no kind of file of pages: page.tsx, layout.tsx, guard.ts, <name>.region.tsx, <name>.action.ts, <name>.dialog.tsx, <name>.form.tsx or <name>.tsx.',
      components: '{{file}}: components/ holds ui/<name>/<name>.tsx (with its .css), blocks/<name>.tsx and layouts/<name>.tsx, and no region nor action.',
      oneAction: 'A *.action.ts exports one action, named as its file: {{expected}}. Each other in a file of its own.',
      oneRegion: 'A *.region.tsx exports one region, {{expected}}, named \'{{name}}\' as its file.',
      actionFile: '{{name}} is an action outside a *.action.ts: pagesAt answers only those of a *.action.ts; put it in {{file}}.',
      regionFile: '{{name}} is a region outside a *.region.tsx: pagesAt paints again only those of a *.region.tsx; put it in {{file}}.',
      piece: 'A {{file}} exports its {{expected}}.',
      jsxSource: `{{file}} must start with ${JSX_PRAGMA}: a page is HTML, its JSX @newt-js/html's, whatever JSX the backend's other .tsx are. eslint --fix writes it, in every page that lacks it.`,
      imports: '{{specifier}}: {{area}} imports {{allowed}} of the pages, never what is above it nor beside it. What two pages use goes in components/blocks/.',
    },
    schema: [],
  },
  create(context) {
    const file = slashed(context.filename)
    const place = placeOf(file)
    if (place === null || /\.test\.tsx?$/.test(file)) return {}
    const { root, inside } = place
    const parts = inside.split('/')
    const base = parts.at(-1)!
    const area = areaOf(inside)
    const kind = NAMED.has(base) ? base : KINDS.find(each => base.endsWith(`.${each}`))
    const name = kind === undefined || NAMED.has(base) ? '' : base.slice(0, -(kind.length + 1))
    return {
      Program(node) {
        const report = (messageId: MessageId, data: Record<string, string> = {}) => context.report({ node, messageId, data: { file: inside, ...data } })
        for (const folder of parts.slice(0, -1)) {
          if (!FOLDER.test(folder)) report('name', { name: folder })
        }
        if (kind === undefined) {
          report('kind')
          return
        }
        if (base.endsWith('.tsx')) {
          const first = node.tokens?.[0]?.range[0] ?? Infinity
          const says = context.sourceCode.getAllComments().some(each => each.range[0] < first && /@jsxImportSource\s+@newt-js\/html(\s|$)/.test(each.value))
          if (!says) context.report({ node, loc: { line: 1, column: 0 }, messageId: 'jsxSource', data: { file: inside }, fix: fixer => fixer.insertTextBeforeRange([0, 0], `${JSX_PRAGMA}\n`) })
        }
        if (name !== '' && !KEBAB.test(name)) report('name', { name: base })
        if (inside.startsWith('components/')) {
          const fits = /^components\/ui\/([^/]+)\/\1\.tsx$/.test(inside) || /^components\/(blocks|layouts)\/[^/]+\.tsx$/.test(inside)
          if (!fits || kind !== 'tsx') report('components')
        }
        const actions = madeBy(node, 'action')
        const regions = madeBy(node, 'region')
        const exported = exportedNames(node)
        const at = (each: { node: TSESTree.Node }, messageId: MessageId, data: Record<string, string>) => context.report({ node: each.node, messageId, data })
        if (kind === 'action.ts') {
          const [only] = actions
          if (actions.length !== 1 || only!.name !== camelCase(name) || !exported.includes(only!.name)) report('oneAction', { expected: camelCase(name) })
        } else {
          for (const each of actions) {
            const named = each.name ?? 'it'
            at(each, 'actionFile', { name: named, file: `${named.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}.action.ts` })
          }
        }
        if (kind === 'region.tsx') {
          const [only] = regions
          const named = only?.first?.type === 'Literal' ? only.first.value : undefined
          if (regions.length !== 1 || only!.name !== pascalCase(name) || named !== name || !exported.includes(only!.name)) report('oneRegion', { expected: pascalCase(name), name })
        } else {
          for (const each of regions) {
            const named = each.first?.type === 'Literal' && typeof each.first.value === 'string' ? each.first.value : 'its-name'
            at(each, 'regionFile', { name: each.name ?? 'it', file: `${named}.region.tsx` })
          }
        }
        const piece = kind === 'dialog.tsx' ? 'Dialog' : kind === 'form.tsx' ? 'Form' : undefined
        if (piece && !exported.includes(`${pascalCase(name)}${piece}`)) {
          report('piece', { file: `*.${kind}`, expected: `${pascalCase(name)}${piece}` })
        }
      },
      ImportDeclaration(node) {
        const specifier = node.source.value
        if (!specifier.startsWith('.')) return
        const target = slashed(resolve(dirname(file), specifier))
        if (!target.startsWith(`${root}/`)) return
        const targetInside = target.slice(root.length + 1)
        const targetArea = areaOf(targetInside)
        const allowed = MAY_IMPORT[area]
        const sameFolder = area === 'page' && targetArea === 'page' && dirname(targetInside) === dirname(inside)
        // The paths of every page, which pagesAt writes for href: any page links to any other.
        const pagesGen = area === 'page' && /^pages\.gen(\.ts)?$/.test(targetInside)
        if (sameFolder || pagesGen || allowed.includes(targetArea)) return
        const what = area === 'page' ? 'a page' : `components/${area}/`
        const says = area === 'page' ? 'its own folder and components/' : allowed.map(each => `components/${each}/`).join(', ')
        context.report({ node, messageId: 'imports', data: { specifier, area: what, allowed: says } })
      },
    }
  },
}
