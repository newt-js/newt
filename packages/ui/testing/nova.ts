import { readFileSync }  from 'node:fs'
import { join }          from 'node:path'
import { default as ts } from 'typescript'

// The classes nova, the default style, gives each marker: `.cn-x… { @apply …; }` in its sheet, a marker's rules joined.
const SHEET = readFileSync(join(import.meta.dir, '../src/core/css/styles/style-nova.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const RULE = /(?:^|[}\s,])\.(cn-[a-z0-9-]+)(?![\w-])[^{};]*\{([^{}]*)\}/g
const NOVA = new Map<string, string>()
for (const [, marker, body] of SHEET.matchAll(RULE)) {
  const classes = /@apply\s+([^;]*)/.exec(body!)?.[1]!.trim()
  NOVA.set(marker!, [NOVA.get(marker!), classes].filter(Boolean).join(' '))
}
// The menu's look is no style's: solid, in the page's colors.
NOVA.set('cn-menu-target', '').set('cn-menu-translucent', '')

const MARKER = /(?<![\w-])cn-[a-z0-9]+(?:-[a-z0-9]+)*(?![\w-])/g
// Stands for a marker with no classes, to be swept with the space before or after it.
const EMPTY = '\uE000'

/** `text` with nova's classes for its markers, the classes the specs assert. */
function resolve(text: string): string {
  return text
    .replace(MARKER, marker => (NOVA.has(marker) ? NOVA.get(marker) || EMPTY : marker))
    .replace(/ ?\uE000 ?/g, gap => (gap.length === 3 ? ' ' : ''))
}

/** Resolves the markers in a file's strings and templates. */
export const nova: ts.TransformerFactory<ts.SourceFile> = context => file => {
  const visit = (node: ts.Node): ts.Node => {
    if (!(ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node))) return ts.visitEachChild(node, visit, context)
    const text = resolve(node.text)
    if (text === node.text) return node
    if (ts.isStringLiteral(node)) return ts.factory.createStringLiteral(text)
    if (ts.isNoSubstitutionTemplateLiteral(node)) return ts.factory.createNoSubstitutionTemplateLiteral(text)
    if (ts.isTemplateHead(node)) return ts.factory.createTemplateHead(text)
    if (ts.isTemplateMiddle(node)) return ts.factory.createTemplateMiddle(text)
    return ts.factory.createTemplateTail(text)
  }
  return ts.visitEachChild(file, visit, context)
}
