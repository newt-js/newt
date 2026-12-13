import { TSESLint }   from '@typescript-eslint/utils'
import { TSESTree }   from '@typescript-eslint/utils'
import { dirname }    from 'node:path'
import { resolve }    from 'node:path'
// --------------------------------------------------------
import { pascalCase } from '../../paths/paths'
import { slashed }    from '../../paths/paths'

type MessageId = 'name' | 'kind' | 'components' | 'folder' | 'oneAction' | 'oneRegion' | 'onePage' | 'actionFile' | 'regionFile' | 'pageFile' | 'piece' | 'imports' | 'jsxSource'

/** A name as files and folders are named: `create-contact`. */
const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

/**
 * The kinds of a page's files, by their ending: the pieces a page is made of. A plain `.ts` is what they share, as a
 * guard; a `.css`, a component's own.
 */
const KINDS = ['page.routes.ts', 'page.tsx', 'pages.ts', 'region.tsx', 'action.ts', 'dialog.tsx', 'form.tsx', 'tsx', 'ts', 'css'] as const

/** The kinds a folder's main piece is of: named as its folder, one per folder. */
const MAIN = new Set(['page.routes.ts', 'page.tsx', 'region.tsx', 'dialog.tsx', 'form.tsx', 'tsx'])

/** What every .tsx of pages starts with: its JSX is HTML, @newt-js/html's, whatever JSX the backend's other .tsx are. */
const JSX_PRAGMA = '/** @jsxImportSource @newt-js/html */'

/** Where a file is among a context's pages: its context, the folder of its pages, and its path inside it. */
function placeOf(file: string): { context: string, root: string, inside: string } | null {
  const found = /^(.*\/contexts\/([^/]+)\/pages)\/(.+)$/.exec(file)
  return found ? { context: found[2]!, root: found[1]!, inside: found[3]! } : null
}

/** What a file of pages is, for what it may import: a context's own component, a block, a layout, or a page's. */
function areaOf(inside: string): 'ui' | 'blocks' | 'layouts' | 'page' {
  if (inside.startsWith('components/ui/')) return 'ui'
  if (inside.startsWith('components/blocks/')) return 'blocks'
  if (inside.startsWith('components/layouts/')) return 'layouts'
  return 'page'
}

/** What each area of components may import from the pages: what is below it, never what is above it nor beside it. */
const MAY_IMPORT: Record<'ui' | 'blocks' | 'layouts', Array<ReturnType<typeof areaOf>>> = {
  ui: ['ui'],
  blocks: ['ui', 'blocks'],
  layouts: ['ui', 'blocks', 'layouts'],
}

/** A folder and every folder above it, inside the pages: '', 'contacts' and 'contacts/contact-rows' for the last. */
function foldersAbove(folder: string): string[] {
  const parts = folder === '.' || folder === '' ? [] : folder.split('/')
  return ['', ...parts.map((_, index) => parts.slice(0, index + 1).join('/'))]
}

/** The folder of a path inside the pages: '' for one at their root. */
const folderOf = (inside: string) => (dirname(inside) === '.' ? '' : dirname(inside))

/**
 * Whether a piece of a page may import another: one in its own folder or under it; or one of what a folder above it
 * holds, in it or in a folder of its own there, as what two of its branches share; never what is inside another
 * branch. And whatever is in components/.
 */
function mayImport(from: string, target: string): boolean {
  const mine = folderOf(from)
  const theirs = folderOf(target)
  const above = foldersAbove(mine)
  return theirs === mine || theirs.startsWith(`${mine === '' ? '' : `${mine}/`}`) || above.includes(theirs) || above.includes(folderOf(theirs))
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
 * A context's pages are found by their names, and their folders say how each page is made: whoever opens one knows
 * what it paints. `<context>.pages.ts` registers them, each page by its `register<Page>Page`; a page is a folder, with
 * its `<page>.page.tsx`, its `…Page`, and its `<page>.page.routes.ts`, which registers it and what it is made of. Each
 * piece it paints is a folder in it, named as it, with its pieces inside: a `<name>.region.tsx`, its `…Region` named as
 * its file; a `<name>.dialog.tsx`, its `…Dialog`; a `<name>.form.tsx`, its `…Form`; a component, `<name>.tsx`. An action,
 * `<name>.action.ts`, its `…Action` named as its file, beside what sends it. What more than one page uses is in
 * `components/`: `ui/<name>/<name>.tsx`, the context's own components, with their styles; `blocks/`; `layouts/`. A piece
 * imports what is under it, and what a folder above it holds, never what is inside another branch. Each `.tsx` starts
 * saying its JSX is `@newt-js/html`'s, so a backend whose other contexts have a React app compiles both.
 */
export const pageFiles: TSESLint.RuleModule<MessageId> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: { description: 'A context\'s pages are found by their names, their folders are how each is made, and each .tsx says its JSX is @newt-js/html\'s.' },
    messages: {
      name: '{{name}}: the files and folders of pages are named in kebab-case, as contact-rows.',
      kind: '{{file}} is no kind of file of pages: <context>.pages.ts, <name>.page.tsx, <name>.page.routes.ts, <name>.region.tsx, <name>.action.ts, <name>.dialog.tsx, <name>.form.tsx, <name>.tsx or <name>.ts.',
      components: '{{file}}: components/ holds ui/<name>/<name>.tsx (with its .css), blocks/<name>.tsx and layouts/<name>.tsx, and no page, region nor action.',
      folder: '{{file}}: a {{kind}} is the main piece of its folder, named as it: {{expected}}. Each piece a page paints is a folder of its own, its pieces inside.',
      oneAction: 'A *.action.ts exports one action, {{expected}}, named \'{{name}}\' as its file.',
      oneRegion: 'A *.region.tsx exports one region, {{expected}}, named \'{{name}}\' as its file.',
      onePage: 'A *.page.tsx exports one page, {{expected}}.',
      actionFile: '{{name}} is an action outside a *.action.ts: put it in {{file}}, as {{expected}}.',
      regionFile: '{{name}} is a region outside a *.region.tsx: put it in {{file}}, as {{expected}}.',
      pageFile: '{{name}} is a page outside a *.page.tsx: put it in {{file}}, as {{expected}}.',
      piece: 'A {{file}} exports its {{expected}}.',
      jsxSource: `{{file}} must start with ${JSX_PRAGMA}: a page is HTML, its JSX @newt-js/html's, whatever JSX the backend's other .tsx are. eslint --fix writes it, in every page that lacks it.`,
      imports: '{{specifier}}: {{area}} imports {{allowed}}, never what is inside another branch. What two pages use goes in components/blocks/.',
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
    const folder = parts.at(-2)
    const area = areaOf(inside)
    const kind = KINDS.find(each => base.endsWith(`.${each}`))
    const name = kind === undefined ? '' : base.slice(0, -(kind.length + 1))
    return {
      Program(node) {
        const report = (messageId: MessageId, data: Record<string, string> = {}) => context.report({ node, messageId, data: { file: inside, ...data } })
        for (const each of parts.slice(0, -1)) {
          if (!KEBAB.test(each)) report('name', { name: each })
        }
        if (kind === undefined) {
          report('kind')
          return
        }
        if (kind === 'css') return
        if (base.endsWith('.tsx')) {
          const first = node.tokens?.[0]?.range[0] ?? Infinity
          const says = context.sourceCode.getAllComments().some(each => each.range[0] < first && /@jsxImportSource\s+@newt-js\/html(\s|$)/.test(each.value))
          if (!says) context.report({ node, loc: { line: 1, column: 0 }, messageId: 'jsxSource', data: { file: inside }, fix: fixer => fixer.insertTextBeforeRange([0, 0], `${JSX_PRAGMA}\n`) })
        }
        if (!KEBAB.test(name)) report('name', { name: base })
        const exported = exportedNames(node)
        if (kind === 'pages.ts') {
          const expected = `register${pascalCase(place.context)}Pages`
          if (inside !== `${place.context}.pages.ts`) report('kind')
          else if (!exported.includes(expected)) report('piece', { file: '<context>.pages.ts', expected })
        }
        if (inside.startsWith('components/')) {
          const fits = /^components\/ui\/([^/]+)\/\1\.(tsx|css)$/.test(inside) || /^components\/(blocks|layouts)\/[^/]+\.tsx$/.test(inside)
          if (!fits || kind !== 'tsx') report('components')
        } else if (MAIN.has(kind) && folder !== name) {
          report('folder', { kind: `*.${kind}`, expected: `${name}/${base}` })
        }
        const at = (each: { node: TSESTree.Node }, messageId: MessageId, data: Record<string, string>) => context.report({ node: each.node, messageId, data })
        const literal = (each: { first: TSESTree.Node | undefined }) => (each.first?.type === 'Literal' && typeof each.first.value === 'string' ? each.first.value : undefined)
        const placed: Array<[callee: string, ending: string, one: MessageId, outside: MessageId]> = [
          ['action', 'action.ts', 'oneAction', 'actionFile'],
          ['region', 'region.tsx', 'oneRegion', 'regionFile'],
          ['page', 'page.tsx', 'onePage', 'pageFile'],
        ]
        for (const [callee, ending, one, outside] of placed) {
          const made = madeBy(node, callee)
          const suffix = pascalCase(callee)
          if (kind === ending) {
            const [only] = made
            const expected = `${pascalCase(name)}${suffix}`
            const named = callee === 'page' || (only && literal(only) === name)
            if (made.length !== 1 || only!.name !== expected || !named || !exported.includes(expected)) report(one, { expected, name })
          } else {
            for (const each of made) {
              const given = literal(each) ?? (each.name?.endsWith(suffix) ? each.name.slice(0, -suffix.length).replace(/[A-Z]/g, (letter, index: number) => `${index === 0 ? '' : '-'}${letter.toLowerCase()}`) : 'its-name')
              at(each, outside, { name: each.name ?? 'it', file: `${given}.${ending}`, expected: `${pascalCase(given)}${suffix}` })
            }
          }
        }
        const piece = kind === 'dialog.tsx' ? 'Dialog' : kind === 'form.tsx' ? 'Form' : kind === 'page.routes.ts' ? 'Page' : undefined
        const expected = kind === 'page.routes.ts' ? `register${pascalCase(name)}Page` : `${pascalCase(name)}${piece}`
        if (piece && !exported.includes(expected)) {
          report('piece', { file: `*.${kind}`, expected })
        }
      },
      ImportDeclaration(node) {
        const specifier = node.source.value
        if (!specifier.startsWith('.')) return
        const target = slashed(resolve(dirname(file), specifier))
        if (!target.startsWith(`${root}/`)) return
        const targetInside = target.slice(root.length + 1)
        const targetArea = areaOf(targetInside)
        if (area === 'page') {
          if (targetArea !== 'page' || mayImport(inside, targetInside)) return
          context.report({ node, messageId: 'imports', data: { specifier, area: 'a piece of a page', allowed: 'what is under its folder, what a folder above it holds, and components/' } })
          return
        }
        const allowed = MAY_IMPORT[area]
        if (allowed.includes(targetArea)) return
        context.report({ node, messageId: 'imports', data: { specifier, area: `components/${area}/`, allowed: allowed.map(each => `components/${each}/`).join(', ') } })
      },
    }
  },
}
