import { TSESLint }    from '@typescript-eslint/utils'
import { TSESTree }    from '@typescript-eslint/utils'
// --------------------------------------------------------
import { nodes }       from '../../ast/ast'
import { textOf }      from '../../ast/ast'
import { unwrap }      from '../../ast/ast'
import { camelCase }   from '../../paths/paths'
import { modulePlace } from '../../paths/paths'
import { rootOf }      from '../../paths/paths'

/** What holds the events an emitter is read from: `orders` of `orders.events.placed`, `this` of `this.events.placed`. */
function holderOf(emitter: TSESTree.Node | undefined): TSESTree.Node | undefined {
  const event = unwrap(emitter)
  if (event?.type !== 'MemberExpression' || event.computed) return undefined
  const events = event.object
  if (events.type !== 'MemberExpression' || events.computed || events.property.type !== 'Identifier' || events.property.name !== 'events') return undefined
  return events.object
}

/** The name of the event read from `events`: `placed` of `orders.events.placed`. */
function eventOf(emitter: TSESTree.Node): string {
  const event = unwrap(emitter) as TSESTree.MemberExpression
  return event.property.type === 'Identifier' ? event.property.name : '…'
}

/**
 * A module never reacts to its own events: they are for other modules. What a save of its own should also do, it defers in
 * that same save as a flow (`persist(entity, { defer: [this.flow(this.count, input)] })`), which runs step by step on the
 * worker, each step a use case. A reaction is `<module>.on(<module>.events.<event>, …)`, or a handler's `subscribe` on its
 * own events whose callback calls a use case of it, or a worker of `workers/` on its own module's event,
 * `<module>.<use-case>.on.<module>.<event>.ts`. Its schedules are not its events: `this.on(this.nightly, …)` is fine.
 */
export const reactionOwnEvents: TSESLint.RuleModule<'own'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A module never reacts to its own events: what its save should also do is a flow it defers.' },
    messages: {
      own: "{{module}} reacts to its own event '{{event}}': a module's events are for the others. What its save should also do, defer it there as a flow: `persist(entity, { defer: [this.flow(this.<flow>, input)] })`, with a `@Flow()` method whose steps are use cases.",
    },
    schema: [],
  },
  create(context) {
    const place = modulePlace(context.filename, rootOf(context))
    if (!place) return {}
    const module = camelCase(place.module)
    const text = (node: TSESTree.Node) => context.sourceCode.getText(node)
    const report = (node: TSESTree.Node, emitter: TSESTree.Node) => context.report({ node, messageId: 'own', data: { module, event: eventOf(emitter) } })

    return {
      Program(node) {
        // `workers/<module>.<use-case>.on.<module>.<event>.ts`: of another context, the event has three parts.
        const [folder, file, ...deeper] = place.inside.split('/')
        if (folder !== 'workers' || !file || deeper.length > 0) return
        const on = file.replace(/\.ts$/, '').split('.on.')[1]?.split('.')
        if (on?.length === 2 && on[0] === place.module) context.report({ node, messageId: 'own', data: { module, event: on[1]! } })
      },
      CallExpression(node) {
        const { callee, arguments: [first, second, third] } = node
        if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') return
        // `<module>.on(<module>.events.<event>, '<use case>', …)`.
        if (callee.property.name === 'on' && textOf(second) !== undefined) {
          const holder = holderOf(first)
          if (first && holder && text(holder) === text(callee.object)) report(first, first)
          return
        }
        // `<module>.events.<event>.subscribe(e => <module>.<use case>(…), { strategy: 'handler', … })`.
        if (callee.property.name !== 'subscribe' || third !== undefined || second?.type !== 'ObjectExpression') return
        const handler = second.properties.some(each => each.type === 'Property' && !each.computed && each.key.type === 'Identifier'
          && each.key.name === 'strategy' && textOf(each.value) === 'handler')
        const holder = holderOf(callee.object)
        if (!handler || !holder || !first) return
        const calls = [...nodes(first)].some(each => each.type === 'CallExpression' && each.callee.type === 'MemberExpression' && text(each.callee.object) === text(holder))
        if (calls) report(callee.object, callee.object)
      },
    }
  },
}
