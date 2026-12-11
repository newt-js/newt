import { TSESLint }   from '@typescript-eslint/utils'
import { TSESTree }   from '@typescript-eslint/utils'
// --------------------------------------------------------
import { appPlaceOf } from '../../paths/paths'

/** The attributes that style an element. */
const STYLING = /^(className|class|style)$/

/** What some kits hand to their element as it is (Reshaped's `attributes`): the same attributes, one step away. */
const PASSED = 'attributes'

/** The tools that make class names. */
const CLASS_TOOLS = new Set(['cn', 'class-variance-authority', 'tailwind-merge', 'clsx'])

/** The one file of an app that imports a stylesheet outside its components/ui/: its start, with the kit's theme. */
const START = 'main.tsx'

/** The name of a key in an object, written as a name or as a string. */
function keyOf(property: TSESTree.Property): string | null {
  if (property.key.type === 'Identifier') return property.key.name
  if (property.key.type === 'Literal' && typeof property.key.value === 'string') return property.key.value
  return null
}

/** The keys of an object written in place that style: `{ className: … }`, `{ style: … }`. */
function stylingKeys(node: TSESTree.Node): TSESTree.Property[] {
  if (node.type !== 'ObjectExpression') return []
  return node.properties.filter((property): property is TSESTree.Property => property.type === 'Property' && STYLING.test(keyOf(property) ?? ''))
}

/**
 * A context's app composes the components the project chose and never styles them, so every screen looks the
 * same: outside its own `components/ui/`, no `className`, `class` nor `style` (nor in an `attributes` handed down), no
 * `<style>`, no tool that makes class names, and no stylesheet but the theme its `main.tsx` imports. Its blocks/
 * and layouts/ compose, as the rest of the app does.
 */
export const appStyles: TSESLint.RuleModule<'style' | 'tools' | 'sheet', [{ folder: string }]> = {
  defaultOptions: [{ folder: 'src/contexts' }],
  meta: {
    type: 'problem',
    docs: { description: "A context's app composes its components and styles nothing, but in its own components/ui/." },
    messages: {
      style: "{{context}}'s app does not style: compose its components with their own props. When nothing composes it, and a person approves it, make one in components/ui/.",
      tools: "'{{path}}' makes class names: only {{context}}'s app components/ui/ style.",
      sheet: "'{{path}}' is a stylesheet: {{context}}'s app imports its components' theme in main.tsx alone, and only its components/ui/ look their own way.",
    },
    schema: [{ type: 'object', properties: { folder: { type: 'string' } }, required: ['folder'], additionalProperties: false }],
  },
  create(context) {
    const [{ folder }] = context.options
    const place = appPlaceOf(context, folder)
    if (!place || place.inside.startsWith('components/ui/')) return {}
    const data = { context: place.context }
    const report = (node: TSESTree.Node) => context.report({ node, messageId: 'style', data })
    return {
      JSXAttribute(node) {
        const name = node.name.type === 'JSXNamespacedName' ? node.name.namespace.name : node.name.name
        if (STYLING.test(name)) report(node)
        const value = node.value?.type === 'JSXExpressionContainer' ? node.value.expression : null
        if (name === PASSED && value) stylingKeys(value).forEach(report)
      },
      JSXSpreadAttribute(node) {
        stylingKeys(node.argument).forEach(report)
      },
      JSXOpeningElement(node) {
        if (node.name.type === 'JSXIdentifier' && node.name.name === 'style') report(node)
      },
      ImportDeclaration(node) {
        const path = node.source.value
        if (CLASS_TOOLS.has(path)) context.report({ node, messageId: 'tools', data: { ...data, path } })
        if (/\.css$/.test(path) && place.inside !== START) context.report({ node, messageId: 'sheet', data: { ...data, path } })
      },
    }
  },
}
