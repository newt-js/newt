import { TSESLint }   from '@typescript-eslint/utils'
// --------------------------------------------------------
import { appPlaceOf } from '../../paths/paths'

/** The line of a doc comment that says why a component is the app's own. */
const WHY = /^\s*\*?\s*Why:\s*\S/m

/**
 * A component that looks its own way (in components/ui/) is the last resort, made with a person's approval: its doc
 * comment says, on a line `Why: …`, why nothing of the project's components composes it. blocks/ and layouts/
 * compose, and need no reason.
 */
export const appComponents: TSESLint.RuleModule<'why', [{ folder: string }]> = {
  defaultOptions: [{ folder: 'src/contexts' }],
  meta: {
    type: 'problem',
    docs: { description: "A component of a context's app's components/ui/ says why nothing of the project's components composes it." },
    messages: {
      why: "{{context}}'s components/ui/ is the last resort, made with a person's approval: say in this file's doc comment, on a line `Why: …`, why nothing of the project's components composes it, or compose those instead, in blocks/ or layouts/.",
    },
    schema: [{ type: 'object', properties: { folder: { type: 'string' } }, required: ['folder'], additionalProperties: false }],
  },
  create(context) {
    const [{ folder }] = context.options
    const place = appPlaceOf(context, folder)
    if (!place?.inside.startsWith('components/ui/') || !/\.tsx$/.test(place.inside)) return {}
    return {
      Program(node) {
        const docs = context.sourceCode.getAllComments().filter(comment => comment.type === 'Block' && comment.value.startsWith('*'))
        if (!docs.some(comment => WHY.test(comment.value))) context.report({ node, loc: { line: 1, column: 0 }, messageId: 'why', data: { context: place.context } })
      },
    }
  },
}
