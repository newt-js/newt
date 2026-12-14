import { TSESLint } from '@typescript-eslint/utils'
import { TSESTree } from '@typescript-eslint/utils'
// --------------------------------------------------------
import { inPages }  from '../../paths/paths'
import { slashed }  from '../../paths/paths'

/** A signal written by hand in an expression: `$kind`, `$createContact.name`. */
const SIGNAL = /\$[A-Za-z_][\w.]*/

/** An attribute's name as JSX writes it: `data-show`, or `data-bind:name` with its key. */
function nameOf(attribute: TSESTree.JSXAttribute): string {
  const { name } = attribute
  return name.type === 'JSXNamespacedName' ? `${name.namespace.name}:${name.name.name}` : name.name
}

/** The text a value says as written: a string, or a template's fixed parts. */
function textOf(node: TSESTree.Node | null | undefined): string | undefined {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value
  if (node?.type === 'TemplateLiteral') return node.quasis.map(each => each.value.cooked ?? each.value.raw).join('')
  if (node?.type === 'JSXExpressionContainer') return textOf(node.expression as TSESTree.Node)
  return undefined
}

/**
 * A page names its signals from their schema, never by hand: `$kind` in a string is a name nobody checks, and a typo
 * does nothing, silently. `data-bind` and `data-signals` are newt's and the kit's to write: a control's `bind`, a form's
 * `initial`, a region's schema, a `dialog()`. In `pages/`, but its tests.
 */
export const pageSignals: TSESLint.RuleModule<'dollar' | 'bind' | 'signals'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A page names its signals from their schema, with set(), signal() and field(), never by hand.' },
    messages: {
      dollar: '{{signal}} is a signal written by hand, which no type checks: write set(action, { … }), signal(region, \'…\') or a dialog()\'s open and close.',
      bind: '{{attribute}}: a control binds its signal with the kit\'s bind and field(action, \'name\'), whose case HTML keeps.',
      signals: '{{attribute}}: a page declares no signal by hand: a form\'s initial, a region\'s schema or a dialog() declare them.',
    },
    schema: [],
  },
  create(context) {
    const file = slashed(context.filename)
    if (!inPages(file) || /\.test\.tsx?$/.test(file)) return {}
    const dollar = (node: TSESTree.Node, text: string | undefined) => {
      const found = text === undefined ? null : SIGNAL.exec(text)
      if (found) context.report({ node, messageId: 'dollar', data: { signal: found[0] } })
    }
    return {
      JSXAttribute(node) {
        const attribute = nameOf(node)
        if (!attribute.startsWith('data-')) return
        if (attribute === 'data-bind' || attribute.startsWith('data-bind:') || attribute.startsWith('data-bind_')) {
          context.report({ node, messageId: 'bind', data: { attribute } })
          return
        }
        if (attribute === 'data-signals' || attribute.startsWith('data-signals:') || attribute.startsWith('data-signals_')) {
          context.report({ node, messageId: 'signals', data: { attribute } })
          return
        }
        dollar(node, textOf(node.value))
      },
      // on('click', '$open = true'): the expression of an event, by hand.
      CallExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'on') return
        for (const argument of node.arguments) dollar(argument, textOf(argument))
      },
    }
  },
}
