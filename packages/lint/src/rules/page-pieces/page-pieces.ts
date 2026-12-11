import { TSESLint } from '@typescript-eslint/utils'
import { TSESTree } from '@typescript-eslint/utils'
// --------------------------------------------------------
import { inPages }  from '../../paths/paths'
import { slashed }  from '../../paths/paths'

type MessageId = 'componentData' | 'oneUseCase' | 'pageChanges'

/** What a use case that only reads is called: what a page and a region may ask a module. */
const READS = /^(get|find|list|paginate|search|count|exists|has|read|load|of|at|by)([A-Z]|$)/

/** What a file of pages is, by its name: one that answers with data, an action, or a component painted with props. */
function roleOf(file: string): 'reads' | 'action' | 'component' | 'frame' {
  const base = file.split('/').at(-1)!
  if (base === 'page.tsx' || base.endsWith('.region.tsx')) return 'reads'
  if (base.endsWith('.action.ts')) return 'action'
  if (base === 'layout.tsx' || base === 'guard.ts') return 'frame'
  return 'component'
}

/** The use case a call asks of a module, if it is one: `contact.create(…)`, `modules.contact.create(…)`. */
function useCaseOf(node: TSESTree.CallExpression, modules: Set<string>): string | null {
  const { callee } = node
  if (callee.type !== 'MemberExpression' || callee.property.type !== 'Identifier') return null
  const { object } = callee
  if (object.type === 'Identifier' && modules.has(object.name)) return callee.property.name
  if (object.type === 'MemberExpression') {
    const owner = object.object
    const isModules = (owner.type === 'Identifier' && owner.name === 'modules') || (owner.type === 'MemberExpression' && owner.property.type === 'Identifier' && owner.property.name === 'modules')
    if (isModules) return callee.property.name
  }
  return null
}

/** Whether a node is inside another, by their places in the file. */
function within(node: TSESTree.Node, outer: TSESTree.Node): boolean {
  return node.range[0] >= outer.range[0] && node.range[1] <= outer.range[1]
}

/**
 * Each piece of a page does one thing, which its name says: a component paints what it is given, and reads no data;
 * an action calls one use case of its module, which does the rest; a page and a region read, and change nothing,
 * which is an action's. So whoever reads one knows what it does without reading it, and what changes is in one place.
 */
export const pagePieces: TSESLint.RuleModule<MessageId> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A component reads no data, an action calls one use case, a page and a region change nothing.' },
    messages: {
      componentData: 'A component paints what it is given and reads no data: {{what}}. Its page or region reads it, and gives it as props.',
      oneUseCase: 'An action calls one use case of its module: this one calls {{calls}}. Make a use case that does both, in the module.',
      pageChanges: '{{call}} looks like it changes something, and a page or a region only reads: changing is an action\'s, in a *.action.ts.',
    },
    schema: [],
  },
  create(context) {
    const file = slashed(context.filename)
    if (!inPages(file) || /\.test\.tsx?$/.test(file)) return {}
    const role = roleOf(file)
    if (role === 'frame') return {}
    // The modules a function takes by name: `{ modules: { contact } }`.
    const modules = new Set<string>()
    const actions: TSESTree.Node[] = []
    const calls: Array<{ node: TSESTree.CallExpression, useCase: string }> = []
    return {
      Property(node) {
        if (node.key.type !== 'Identifier' || node.key.name !== 'modules' || node.parent.type !== 'ObjectPattern') return
        if (role === 'component') {
          context.report({ node, messageId: 'componentData', data: { what: 'it takes modules' } })
          return
        }
        if (node.value.type === 'ObjectPattern') {
          for (const each of node.value.properties) {
            if (each.type === 'Property' && each.value.type === 'Identifier') modules.add(each.value.name)
          }
        }
      },
      MemberExpression(node) {
        if (role === 'component' && node.property.type === 'Identifier' && node.property.name === 'modules') {
          context.report({ node, messageId: 'componentData', data: { what: 'it reads modules' } })
        }
      },
      AwaitExpression(node) {
        if (role === 'component') context.report({ node, messageId: 'componentData', data: { what: 'it awaits' } })
      },
      CallExpression(node) {
        if (node.callee.type === 'Identifier' && node.callee.name === 'fetch' && role === 'component') {
          context.report({ node, messageId: 'componentData', data: { what: 'it fetches' } })
        }
        if (node.callee.type === 'Identifier' && node.callee.name === 'action' && node.arguments[1]) actions.push(node.arguments[1])
        const useCase = useCaseOf(node, modules)
        if (useCase !== null) calls.push({ node, useCase })
      },
      'Program:exit'() {
        if (role === 'reads') {
          for (const { node, useCase } of calls) {
            if (!READS.test(useCase)) context.report({ node, messageId: 'pageChanges', data: { call: `${useCase}()` } })
          }
        }
        if (role === 'action') {
          for (const run of actions) {
            const inside = calls.filter(each => within(each.node, run))
            if (inside.length > 1) context.report({ node: run, messageId: 'oneUseCase', data: { calls: inside.map(each => `${each.useCase}()`).join(', ') } })
          }
        }
      },
    }
  },
}
