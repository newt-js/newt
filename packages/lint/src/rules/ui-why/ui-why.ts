import { TSESLint }     from '@typescript-eslint/utils'
import { readFileSync } from 'node:fs'
import { readdirSync }  from 'node:fs'
import { basename }     from 'node:path'
import { dirname }      from 'node:path'
import { join }         from 'node:path'
// --------------------------------------------------------
import { inUi }         from '../../paths/paths'
import { slashed }      from '../../paths/paths'

/** A variable a stylesheet reads: `var(--ui-border)`, by its name. */
const VARIABLE = /var\(\s*--([\w-]+)/g

/** A variable a stylesheet sets: `--kind-card-gap: 1rem`, by its name. */
const DEFINED = /(?<![\w-])--([\w-]+)\s*:/g

/** A class a selector names: `.kind-card`, not `0.5rem`. */
const SELECTOR_CLASS = /(?<![\w-])\.([A-Za-z_][\w-]*)/g

/** A stylesheet's rules, without its comments, strings and urls, which may say anything. */
function rulesOf(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\([^)]*\)/g, 'url()').replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""')
}

/** Whether a class is a component's own: `kind-card`, `kind-card-title`, `kind-card__title`. */
function ownClass(name: string, own: string): boolean {
  return name === own || name.startsWith(`${own}-`) || name.startsWith(`${own}_`)
}

/**
 * A context's own component is the exception to the kit, made because the kit has not what it needs: it says why, with
 * a `Why:` in its comment, which a person approves. Its stylesheet reads the theme by the kit's names, `--ui-*`,
 * never Basecoat's nor its own: so it follows the kit's theme, and the kit can change underneath. In
 * `pages/components/ui/<name>/`, but its tests.
 */
export const uiWhy: TSESLint.RuleModule<'why' | 'variable' | 'foreignClass' | 'inlineStyle' | 'cssImport' | 'defines'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A context\'s own component says why the kit is not enough, and reads only the kit\'s variables.' },
    messages: {
      why: 'A component of components/ui/ is an exception to the kit: say why in its comment, a line `Why: …` that a person approved; else, compose the kit\'s.',
      variable: '{{file}} reads --{{variable}}: a component\'s stylesheet reads the theme by the kit\'s names, --ui-*, never Basecoat\'s nor one of its own.',
      foreignClass: '{{where}}: .{{name}} is not this component\'s, whose classes start with {{own}}: Basecoat\'s are the kit\'s, and another\'s, its own.',
      inlineStyle: 'style: a component\'s styles are in its .css, beside it, which reads the kit\'s --ui-*.',
      cssImport: '{{file}} imports {{source}}: a component\'s stylesheet is its own rules alone; the kit\'s comes with pagesAt\'s ui.',
      defines: '{{file}} sets --{{variable}}: a component sets only its own variables, --{{own}}-*; the theme\'s are the kit\'s.',
    },
    schema: [],
  },
  create(context) {
    const file = slashed(context.filename)
    if (!inUi(file) || /\.test\.tsx?$/.test(file)) return {}
    const own = basename(dirname(file))
    return {
      JSXAttribute(node) {
        if (node.name.type !== 'JSXIdentifier') return
        if (node.name.name === 'style') {
          context.report({ node, messageId: 'inlineStyle' })
          return
        }
        if (node.name.name !== 'class' || node.value?.type !== 'Literal' || typeof node.value.value !== 'string') return
        for (const name of node.value.value.split(/\s+/).filter(Boolean)) {
          if (!ownClass(name, own)) context.report({ node, messageId: 'foreignClass', data: { where: 'class', name, own } })
        }
      },
      Program(node) {
        if (!context.sourceCode.getAllComments().some(comment => /(^|\n)\s*\*?\s*Why:\s*\S/.test(comment.value))) {
          context.report({ node, messageId: 'why' })
        }
        const folder = dirname(context.filename)
        for (const sheet of readdirSync(folder).filter(each => each.endsWith('.css')).sort()) {
          const text = readFileSync(join(folder, sheet), 'utf8')
          const css = rulesOf(text)
          for (const [, variable] of css.matchAll(VARIABLE)) {
            if (!variable!.startsWith('ui-')) context.report({ node, messageId: 'variable', data: { file: sheet, variable: variable! } })
          }
          for (const [, source] of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@import\s+([^;]+);?/g)) context.report({ node, messageId: 'cssImport', data: { file: sheet, source: source!.trim() } })
          for (const [, variable] of css.matchAll(DEFINED)) {
            if (!variable!.startsWith(`${own}-`)) context.report({ node, messageId: 'defines', data: { file: sheet, variable: variable!, own } })
          }
          for (const [, name] of css.matchAll(SELECTOR_CLASS)) {
            if (!ownClass(name!, own)) context.report({ node, messageId: 'foreignClass', data: { where: sheet, name: name!, own } })
          }
        }
      },
    }
  },
}
