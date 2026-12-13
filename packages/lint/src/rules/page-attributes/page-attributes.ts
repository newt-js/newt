import { TSESLint } from '@typescript-eslint/utils'
// --------------------------------------------------------
import { inPages }  from '../../paths/paths'
import { slashed }  from '../../paths/paths'

/** React's names, which a page painted on the server, as HTML, does not have. */
const REACT_PROPS: Record<string, string> = { className: 'class', htmlFor: 'for', dangerouslySetInnerHTML: 'raw()', key: 'nothing: there is no list to reconcile' }

/**
 * A page is HTML painted on the server, and Datastar what it does in the browser: no React. Its props are HTML's, its
 * events Datastar's `on()`, its state signals; and an attribute's key, which HTML lowers, is kebab-case:
 * `data-on:newt-repaint`, never `data-bind:newName`, which binds `$newname`. In `pages/`, its components too.
 */
export const pageAttributes: TSESLint.RuleModule<'reactProp' | 'event' | 'react' | 'hook' | 'casing'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A page is HTML and Datastar, not React: HTML\'s attributes, on() for events, signals for state, kebab-case keys.' },
    messages: {
      reactProp: '{{prop}} is React\'s: a page painted on the server writes {{instead}}.',
      event: '{{prop}} is React\'s, and no browser runs it: an event is Datastar\'s, {...on(\'{{event}}\', …)}.',
      react: '{{source}}: a page is painted on the server with @newt-js/html, never with React.',
      hook: '{{hook}}() is a hook of React\'s: what a page keeps in the browser is a signal, from a schema; what it reads, its page or region reads.',
      casing: '{{attribute}}: HTML lowers an attribute\'s name, and Datastar reads it as {{lowered}}: write its key in kebab-case, {{kebab}}.',
    },
    schema: [],
  },
  create(context) {
    const file = slashed(context.filename)
    if (!inPages(file) || /\.test\.tsx?$/.test(file)) return {}
    return {
      JSXAttribute(node) {
        const { name } = node
        if (name.type === 'JSXNamespacedName') {
          const attribute = `${name.namespace.name}:${name.name.name}`
          if (/[A-Z]/.test(attribute)) {
            const kebab = attribute.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)
            context.report({ node, messageId: 'casing', data: { attribute, lowered: attribute.toLowerCase(), kebab } })
          }
          return
        }
        if (REACT_PROPS[name.name]) {
          context.report({ node, messageId: 'reactProp', data: { prop: name.name, instead: REACT_PROPS[name.name]! } })
        } else if (/^on[A-Z]/.test(name.name)) {
          context.report({ node, messageId: 'event', data: { prop: name.name, event: name.name.slice(2).toLowerCase() } })
        }
      },
      ImportDeclaration(node) {
        const source = node.source.value
        if (/^(react|react-dom|preact)(\/|$)/.test(source)) context.report({ node, messageId: 'react', data: { source } })
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && /^use[A-Z]/.test(node.callee.name)) {
          context.report({ node, messageId: 'hook', data: { hook: node.callee.name } })
        }
      },
    }
  },
}
