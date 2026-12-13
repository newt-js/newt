import { TSESLint }    from '@typescript-eslint/utils'
import { readdirSync } from 'node:fs'
import { dirname }     from 'node:path'
// --------------------------------------------------------
import { inPages }     from '../../paths/paths'
import { inUi }        from '../../paths/paths'
import { slashed }     from '../../paths/paths'

/** The attributes that style what they are on, which a page never writes. */
const STYLING = new Set(['class', 'className', 'style'])

/** The stylesheets beside a file, by name. */
function stylesheetsBeside(file: string): string[] {
  try {
    return readdirSync(dirname(file)).filter(each => each.endsWith('.css')).sort()
  } catch {
    return []
  }
}

/**
 * A page, a region, a form or a dialog is a composition of the kit's components and of the context's own, never of
 * HTML nor of styles of its own: what it looks like is the kit's, and is the same on every page. What the kit has not,
 * a component in `components/ui/<name>/` makes, once, with its why. In `pages/`, but `components/ui/` and the tests.
 */
export const pageComposition: TSESLint.RuleModule<'element' | 'rawHtml' | 'styling' | 'stylesheet' | 'basecoat' | 'cssFile'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A page is composed of the kit\'s components and the context\'s own, with no HTML nor style of its own.' },
    messages: {
      element: '<{{element}}> is HTML in a page: compose it of the kit\'s components (Stack, Card, Button…), or make the one it lacks in components/ui/<name>/.',
      rawHtml: '{{call}} is HTML written as text in a page: compose it of the kit\'s components, or make the one it lacks in components/ui/<name>/.',
      styling: '{{attribute}} styles a page: what it looks like is the kit\'s; lay it out with Stack, Inline or Grid, or make a component in components/ui/<name>/.',
      stylesheet: '{{source}}: a page imports no stylesheet: the kit\'s comes with pagesAt\'s ui, and a component\'s own is the .css beside it in components/ui/<name>/.',
      basecoat: 'basecoat-css is the kit\'s, and nothing outside @newt-js/ui-basecoat reads it: compose its components, and give pagesAt ui: basecoat.',
      cssFile: '{{file}} is a stylesheet outside components/ui/: a page has none; a component\'s own goes beside it in components/ui/<name>/.',
    },
    schema: [],
  },
  create(context) {
    const file = slashed(context.filename)
    if (!inPages(file) || inUi(file) || /\.test\.tsx?$/.test(file)) return {}
    return {
      Program(node) {
        for (const each of stylesheetsBeside(context.filename)) context.report({ node, messageId: 'cssFile', data: { file: each } })
      },
      JSXOpeningElement(node) {
        if (node.name.type === 'JSXIdentifier' && /^[a-z]/.test(node.name.name)) {
          context.report({ node, messageId: 'element', data: { element: node.name.name } })
        }
      },
      JSXAttribute(node) {
        const { name } = node
        const attribute = name.type === 'JSXNamespacedName' ? `${name.namespace.name}:${name.name.name}` : name.name
        // class and style, and Datastar's that set them: data-class, data-style, data-attr:class.
        if (STYLING.has(attribute) || /^data-(class|style)([:_]|$)/.test(attribute) || /^data-attr:(class|style)(__|$)/.test(attribute)) {
          context.report({ node, messageId: 'styling', data: { attribute } })
        }
      },
      NewExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'Html') context.report({ node, messageId: 'rawHtml', data: { call: 'new Html(…)' } })
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'raw') context.report({ node, messageId: 'rawHtml', data: { call: 'raw(…)' } })
      },
      ImportDeclaration(node) {
        const source = node.source.value
        if (source === 'basecoat-css' || source.startsWith('basecoat-css/')) {
          context.report({ node, messageId: 'basecoat' })
        } else if (source.endsWith('.css')) {
          context.report({ node, messageId: 'stylesheet', data: { source } })
        }
      },
    }
  },
}
