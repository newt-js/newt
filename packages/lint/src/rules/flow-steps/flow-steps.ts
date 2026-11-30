import { TSESLint }   from '@typescript-eslint/utils'
import { TSESTree }   from '@typescript-eslint/utils'
import { posix }      from 'node:path'
// --------------------------------------------------------
import { importedAs } from '../../ast/ast'
import { nodes }      from '../../ast/ast'
import { textOf }     from '../../ast/ast'
import { slashed }    from '../../paths/paths'

/** What a module reads or writes through: another module, its repository, its base (the clock, the email…). */
const OUTSIDE = new Set(['deps', 'repository', 'base'])

/** `@Flow`, `@core.Flow` or the name `Flow` is imported under, called or not. */
function isFlow(decorator: TSESTree.Decorator, flows: Set<string>): boolean {
  const expression = decorator.expression.type === 'CallExpression' ? decorator.expression.callee : decorator.expression
  if (expression.type === 'Identifier') return flows.has(expression.name)
  return expression.type === 'MemberExpression' && !expression.computed && expression.property.type === 'Identifier' && expression.property.name === 'Flow'
}

/** A call of the flow's `step`: `step('count', () => …)`. */
function isStep(node: TSESTree.Node, step: string): node is TSESTree.CallExpression {
  return node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === step
}

/** The step whose function `node` is in, under the flow's body: `null` between steps. */
function stepAround(node: TSESTree.Node, step: string, body: TSESTree.Node): TSESTree.CallExpression | null {
  for (let around = node.parent; around && around !== body; around = around.parent) {
    if (isStep(around, step) && around.arguments.some(each => each !== node && isInside(node, each))) return around
  }
  return null
}

function isInside(node: TSESTree.Node, container: TSESTree.Node): boolean {
  for (let around: TSESTree.Node | undefined = node; around; around = around.parent) {
    if (around === container) return true
  }
  return false
}

/**
 * A flow runs again from its first step that did not end, and what it does between steps runs again with it: what reads or
 * writes goes in a step, which runs as a use case and keeps what it gives. So, in a `@Flow()` method of a module's file,
 * `this.deps`, `this.repository` and `this.base` are used only inside a step; each step is named with a string of its own,
 * once, since its name is what its result is kept by; and no step is inside another.
 */
export const flowSteps: TSESLint.RuleModule<'outside' | 'name' | 'repeated' | 'nested'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'What a flow reads or writes is in a step, each named once with a string of its own.' },
    messages: {
      outside: "'this.{{field}}' is used between the steps of {{flow}}, which run again when it resumes: read or write it in a step, `await {{step}}('<name>', () => …)`.",
      name: 'A step of {{flow}} is named with a string as it is written, `{{step}}(\'count\', …)`: its name is what its result is kept by.',
      repeated: "{{flow}} has a step '{{name}}' already: a resumed flow would give this one the other's result. Name it otherwise.",
      nested: 'A step of {{flow}} is inside another: each step is a use case of its own, run one after the other.',
    },
    schema: [],
  },
  create(context) {
    if (!posix.basename(slashed(context.filename)).endsWith('.module.ts')) return {}
    const flows = importedAs(context.sourceCode.ast, 'Flow')

    return {
      MethodDefinition(method) {
        if (!method.decorators.some(each => isFlow(each, flows)) || !method.value.body) return
        const [first] = method.value.params
        const step = first?.type === 'Identifier' ? first.name : null
        if (!step) return
        const flow = method.key.type === 'Identifier' ? method.key.name : 'this flow'
        const body = method.value.body
        const named = new Set<string>()
        for (const node of nodes(body)) {
          if (isStep(node, step)) {
            const name = textOf(node.arguments[0])
            if (name === undefined) {
              context.report({ node: node.arguments[0] ?? node, messageId: 'name', data: { flow, step } })
            } else if (named.has(name)) {
              context.report({ node: node.arguments[0]!, messageId: 'repeated', data: { flow, name } })
            }
            if (name !== undefined) named.add(name)
            if (stepAround(node, step, body)) context.report({ node, messageId: 'nested', data: { flow } })
            continue
          }
          if (node.type !== 'MemberExpression' || node.computed || node.object.type !== 'ThisExpression' || node.property.type !== 'Identifier') continue
          if (!OUTSIDE.has(node.property.name) || stepAround(node, step, body)) continue
          context.report({ node, messageId: 'outside', data: { field: node.property.name, flow, step } })
        }
      },
    }
  },
}
