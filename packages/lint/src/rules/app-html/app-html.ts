import { TSESLint }   from '@typescript-eslint/utils'
// --------------------------------------------------------
import { appPlaceOf } from '../../paths/paths'

/** An element of the browser's own, as JSX writes it: lowercase (`div`, `h1`), not a component. */
const INTRINSIC = /^[a-z]/

/**
 * A context's app is made of components: outside its components/ui/, no element of the browser's own. A `div`,
 * an `h1` or a `p` is one of the components the project chose (a box, a heading, a text).
 */
export const appHtml: TSESLint.RuleModule<'html', [{ folder: string }]> = {
  defaultOptions: [{ folder: 'src/contexts' }],
  meta: {
    type: 'problem',
    docs: { description: "A context's app is made of components: no element of the browser's own, but in its components/ui/." },
    messages: {
      html: '<{{element}}> is the browser\'s own: compose the components the project chose instead (a box, a heading, a text), or, when nothing composes it and a person approves it, make one in components/ui/.',
    },
    schema: [{ type: 'object', properties: { folder: { type: 'string' } }, required: ['folder'], additionalProperties: false }],
  },
  create(context) {
    const [{ folder }] = context.options
    const place = appPlaceOf(context, folder)
    if (!place || place.inside.startsWith('components/ui/')) return {}
    return {
      JSXOpeningElement(node) {
        if (node.name.type === 'JSXIdentifier' && INTRINSIC.test(node.name.name)) context.report({ node, messageId: 'html', data: { element: node.name.name } })
        if (node.name.type === 'JSXNamespacedName') context.report({ node, messageId: 'html', data: { element: `${node.name.namespace.name}:${node.name.name.name}` } })
      },
    }
  },
}
