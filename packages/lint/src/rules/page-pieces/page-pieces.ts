import { TSESLint } from '@typescript-eslint/utils'
import { TSESTree } from '@typescript-eslint/utils'
// --------------------------------------------------------
import { inPages }  from '../../paths/paths'
import { slashed }  from '../../paths/paths'

type MessageId = 'componentData' | 'oneUseCase' | 'pageChanges'

/** What a use case that only reads is called: what a page and a region may ask a module. */
const READS = /^(get|find|list|paginate|search|count|exists|has|read|load|of|at|by)([A-Z]|$)/

/** What a file of pages is, by its name: one that answers with data, an action, a component painted with props, or what registers them. */
function roleOf(file: string): 'reads' | 'action' | 'component' | 'frame' {
  const base = file.split('/').at(-1)!
  if (base.endsWith('.page.tsx') || base.endsWith('.region.tsx')) return 'reads'
  if (base.endsWith('.action.ts')) return 'action'
  // What registers them, and what they share, as a guard: not a piece that paints.
  if (base.endsWith('.ts')) return 'frame'
  return 'component'
}

/** What an expression is, of the modules a piece is given: all of them, one, or one's use case; or none of these. */
type Taint = 'modules' | 'module' | 'useCase' | null

/** The modules, a module and the use cases a file has names for, as it takes them apart or names them again. */
class Names {
  readonly modules = new Set(['modules'])
  readonly module = new Set<string>()
  readonly useCases = new Map<string, string>()

  /** What an expression is: `props.modules`, `modules.contact`, `contact.update`, `c['update']`. */
  of(node: TSESTree.Node): Taint {
    if (node.type === 'Identifier') {
      if (this.modules.has(node.name)) return 'modules'
      if (this.module.has(node.name)) return 'module'
      return this.useCases.has(node.name) ? 'useCase' : null
    }
    if (node.type === 'ChainExpression' || node.type === 'TSNonNullExpression' || node.type === 'TSAsExpression') return this.of(node.expression)
    if (node.type !== 'MemberExpression') return null
    if (!node.computed && node.property.type === 'Identifier' && node.property.name === 'modules') return 'modules'
    const owner = this.of(node.object)
    if (owner === 'modules') return 'module'
    return owner === 'module' ? 'useCase' : null
  }

  /** Names what a declaration takes from the modules: `const c = modules.contact`, `const { update } = contact`. */
  declare(id: TSESTree.Node, taint: Taint): void {
    if (taint === null) return
    if (id.type === 'Identifier') {
      if (taint === 'useCase') this.useCases.set(id.name, '?')
      else (taint === 'modules' ? this.modules : this.module).add(id.name)
      return
    }
    if (id.type !== 'ObjectPattern') return
    for (const each of id.properties) {
      if (each.type !== 'Property') continue
      const key = !each.computed && each.key.type === 'Identifier' ? each.key.name : '?'
      const value = each.value.type === 'AssignmentPattern' ? each.value.left : each.value
      if (taint === 'modules') this.declare(value, 'module')
      else if (taint === 'module' && value.type === 'Identifier') this.useCases.set(value.name, key)
    }
  }

  /** The use case a call asks of a module, if it is one: `contact.create(…)`, `c['update'](…)`, `update(…)`; `?` unknown. */
  useCaseOf(node: TSESTree.CallExpression): string | null {
    const { callee } = node
    if (callee.type === 'Identifier' && this.useCases.has(callee.name)) return this.useCases.get(callee.name)!
    if (callee.type !== 'MemberExpression' || this.of(callee) !== 'useCase') return null
    if (!callee.computed && callee.property.type === 'Identifier') return callee.property.name
    return callee.property.type === 'Literal' && typeof callee.property.value === 'string' ? callee.property.value : '?'
  }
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
    const names = new Names()
    const actions: TSESTree.Node[] = []
    const calls: Array<{ node: TSESTree.CallExpression, useCase: string }> = []
    const readsData = (node: TSESTree.Node, what: string) => context.report({ node, messageId: 'componentData', data: { what } })
    return {
      Property(node) {
        // { modules: { contact } }, { modules }, { modules: m }: what a function takes of its props.
        if (node.parent.type !== 'ObjectPattern' || node.computed || node.key.type !== 'Identifier' || node.key.name !== 'modules') return
        if (role === 'component') {
          readsData(node, 'it takes modules')
          return
        }
        if (node.value.type === 'ObjectPattern') names.declare(node.value, 'modules')
        else if (node.value.type === 'Identifier') names.modules.add(node.value.name)
      },
      VariableDeclarator(node) {
        if (node.init) names.declare(node.id, names.of(node.init))
      },
      MemberExpression(node) {
        if (role === 'component' && !node.computed && node.property.type === 'Identifier' && node.property.name === 'modules') readsData(node, 'it reads modules')
      },
      AwaitExpression(node) {
        if (role === 'component') readsData(node, 'it awaits')
      },
      ImportDeclaration(node) {
        if (role === 'component' && node.importKind !== 'type' && /\.context(\.ts)?$/.test(node.source.value)) readsData(node, `it imports ${node.source.value}`)
      },
      CallExpression(node) {
        const { callee } = node
        if (role === 'component' && callee.type === 'Identifier' && callee.name === 'fetch') readsData(node, 'it fetches')
        if (role === 'component' && callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier' && callee.property.name === 'then') readsData(node, 'it waits for a promise')
        if (callee.type === 'Identifier' && callee.name === 'action' && node.arguments[1]) actions.push(node.arguments[1])
        const useCase = names.useCaseOf(node)
        if (useCase !== null) calls.push({ node, useCase })
      },
      'Program:exit'() {
        if (role === 'reads') {
          for (const { node, useCase } of calls) {
            if (!READS.test(useCase)) context.report({ node, messageId: 'pageChanges', data: { call: useCase === '?' ? 'A use case named by an expression' : `${useCase}()` } })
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
