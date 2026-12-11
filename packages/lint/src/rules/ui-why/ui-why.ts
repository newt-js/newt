import { TSESLint }     from '@typescript-eslint/utils'
import { readFileSync } from 'node:fs'
import { readdirSync }  from 'node:fs'
import { dirname }      from 'node:path'
import { join }         from 'node:path'
// --------------------------------------------------------
import { inUi }         from '../../paths/paths'
import { slashed }      from '../../paths/paths'

/** A variable a stylesheet reads: `var(--ui-border)`, by its name. */
const VARIABLE = /var\(\s*--([\w-]+)/g

/**
 * A context's own component is the exception to the kit, made because the kit has not what it needs: it says why, with
 * a `Why:` in its comment, which a person approves. Its stylesheet reads the theme by the kit's names, `--ui-*`,
 * never Basecoat's nor its own: so it follows the kit's theme, and the kit can change underneath. In
 * `pages/components/ui/<name>/`, but its tests.
 */
export const uiWhy: TSESLint.RuleModule<'why' | 'variable'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A context\'s own component says why the kit is not enough, and reads only the kit\'s variables.' },
    messages: {
      why: 'A component of components/ui/ is an exception to the kit: say why in its comment, a line `Why: …` that a person approved; else, compose the kit\'s.',
      variable: '{{file}} reads --{{variable}}: a component\'s stylesheet reads the theme by the kit\'s names, --ui-*, never Basecoat\'s nor one of its own.',
    },
    schema: [],
  },
  create(context) {
    const file = slashed(context.filename)
    if (!inUi(file) || /\.test\.tsx?$/.test(file)) return {}
    return {
      Program(node) {
        if (!context.sourceCode.getAllComments().some(comment => /(^|\n)\s*\*?\s*Why:\s*\S/.test(comment.value))) {
          context.report({ node, messageId: 'why' })
        }
        const folder = dirname(context.filename)
        for (const sheet of readdirSync(folder).filter(each => each.endsWith('.css')).sort()) {
          for (const [, variable] of readFileSync(join(folder, sheet), 'utf8').matchAll(VARIABLE)) {
            if (!variable!.startsWith('ui-')) context.report({ node, messageId: 'variable', data: { file: sheet, variable: variable! } })
          }
        }
      },
    }
  },
}
