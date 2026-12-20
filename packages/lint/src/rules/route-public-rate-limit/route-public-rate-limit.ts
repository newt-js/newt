import { ASTUtils }     from '@typescript-eslint/utils'
import { TSESLint }     from '@typescript-eslint/utils'
import { TSESTree }     from '@typescript-eslint/utils'
// --------------------------------------------------------
import { constOf }      from '../../ast/ast'
import { endpointOf }   from '../../ast/ast'
import { isApiFile }    from '../../ast/ast'
import { isDotted }     from '../../ast/ast'
import { keyOf }        from '../../ast/ast'
import type { Context } from '../../paths/paths'

/** The methods of a route that writes: a GET only reads. */
const WRITES = new Set(['post', 'put', 'patch', 'delete'])

/** The options a route was given, written in place or in a `const` of the file; null if they cannot be seen. */
function optionsOf(context: Context, node: TSESTree.Node | undefined): TSESTree.ObjectExpression | null {
  if (node?.type === 'ObjectExpression') return node
  if (node?.type !== 'Identifier') return null
  const def = ASTUtils.findVariable(context.sourceCode.getScope(node), node.name)?.defs[0]?.node
  return def?.type === 'VariableDeclarator' && def.init?.type === 'ObjectExpression' ? def.init : null
}

/**
 * The options of the groups an endpoint is written on, from its own outwards: `group('/notes', { public: true })`,
 * `notes.group('/:noteId', …)`, `notes.item` of `const notes = { item: group(…) }`, written in place or in a `const`
 * of the file. None for a group it cannot follow, as another module's; `null` if a group's options cannot be seen.
 */
function groupsOf(context: Context, node: TSESTree.Node): TSESTree.Node[] | null {
  let call = constOf(context, node)
  if (call?.type === 'MemberExpression' && call.property.type === 'Identifier' && !call.computed) {
    const name = call.property.name
    const holder = constOf(context, call.object)
    const property = holder?.type === 'ObjectExpression' ? holder.properties.find(each => each.type === 'Property' && keyOf(each) === name) : undefined
    call = property?.type === 'Property' ? constOf(context, property.value) : undefined
  }
  if (call?.type !== 'CallExpression') return []
  const { callee } = call
  const named = callee.type === 'Identifier' && callee.name === 'group'
  if (!named && !isDotted(callee, 'group')) return []
  const own = call.arguments[1] ? constOf(context, call.arguments[1]) : undefined
  if (call.arguments[1] && !own) return null
  const outer = named ? [] : groupsOf(context, (callee as TSESTree.MemberExpression).object)
  return outer && (own ? [own, ...outer] : outer)
}

/**
 * A public route that writes takes a rate limit: anyone can call it without a session, and each call writes, so with no
 * limit a script fills the database or tries passwords at will. In a `*.api.ts`, `endpoint.post(path, { public: true,
 * handler })` or a group's `item.post(path, …)`, public by itself or by its group (`group('/notes', { public: true })`),
 * and limited by itself or by its group; in a `*.routes.ts`, `router.post(path, handler, { public: true })`;
 * either without `rateLimit`.
 */
export const routePublicRateLimit: TSESLint.RuleModule<'limit'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A public route that writes takes a rate limit.' },
    messages: {
      limit: 'A public {{method}} writes for anyone without a session: give it a `rateLimit` (`{ limit: rateLimits.define(…), by: \'ip\' }`) among its options.',
    },
    schema: [],
  },
  create(context) {
    const isApi = isApiFile(context.filename)
    if (!isApi && !context.filename.endsWith('.routes.ts')) return {}
    // The route's own options first, then its groups' from the innermost: the first that says `public` decides it.
    const check = (method: string, node: TSESTree.Node, options: (TSESTree.Node | null | undefined)[]) => {
      // Options it cannot see, or spread from elsewhere: it says nothing of them.
      if (!WRITES.has(method)) return
      const seen = options.map(each => (each?.type === 'ObjectExpression' && each.properties.every(one => one.type === 'Property') ? each.properties as TSESTree.Property[] : null))
      if (seen.some(each => !each)) return
      const all = seen as TSESTree.Property[][]
      const said = all.map(properties => properties.find(each => keyOf(each) === 'public')).find(Boolean)
      const isPublic = said?.value.type === 'Literal' && said.value.value === true
      const limited = all.some(properties => properties.some(each => keyOf(each) === 'rateLimit'))
      if (isPublic && !limited) context.report({ node, messageId: 'limit', data: { method: method.toUpperCase() } })
    }
    return {
      CallExpression(node) {
        const endpoint = isApi ? endpointOf(node, context) : null
        if (endpoint) {
          const groups = groupsOf(context, (node.callee as TSESTree.MemberExpression).object)
          if (groups) check(endpoint.method, endpoint.spec, [endpoint.spec, ...groups])
          return
        }
        const { callee } = node
        if (isApi || !isDotted(callee) || node.arguments.length < 3) return
        const options = optionsOf(context, node.arguments[2])
        if (options) check(callee.property.name, options, [options])
      },
    }
  },
}
