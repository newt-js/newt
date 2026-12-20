import { TSESLint }      from '@typescript-eslint/utils'
import type { TSESTree } from '@typescript-eslint/utils'
import { default as ts } from 'typescript'
// --------------------------------------------------------
import { endpointOf }    from '../../ast/ast'
import { isDotted }      from '../../ast/ast'
import { textOf }        from '../../ast/ast'
import { ROOT }          from '../../paths/paths'
import { absolute }      from '../../paths/paths'
import { contextOf }     from '../../paths/paths'
import { modulePlace }   from '../../paths/paths'
import { pluralsOf }     from '../../paths/paths'
import { real }          from '../../paths/paths'
import { rootOf }        from '../../paths/paths'
import { typesOf }       from '../../paths/paths'

/** What registers a route on a router or a group. */
const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete'])

/** What TypeScript calls newt's routers. */
const ROUTERS = new Set(['HttpRouter', 'HttpGroup'])

/** Without types, a router is `router`, or a parameter given the type HttpRouter. */
function isRouterParameter(node: TSESTree.Parameter): node is TSESTree.Identifier {
  if (node.type !== 'Identifier') return false
  const annotation = node.typeAnnotation?.typeAnnotation
  return annotation?.type === 'TSTypeReference' && annotation.typeName.type === 'Identifier' && annotation.typeName.name === 'HttpRouter'
}

/** The text a path is, read through consts, templates and `+`: undefined when it cannot be read. */
function textIn(checker: ts.TypeChecker, node: ts.Node, seen = new Set<ts.Node>()): string | undefined {
  if (seen.has(node)) return undefined
  seen.add(node)
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return textIn(checker, node.expression, seen)
  if (ts.isTemplateExpression(node)) {
    let text = node.head.text
    for (const span of node.templateSpans) {
      const part = textIn(checker, span.expression, seen)
      if (part === undefined) return undefined
      text += part + span.literal.text
    }
    return text
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = textIn(checker, node.left, seen)
    const right = textIn(checker, node.right, seen)
    return left === undefined || right === undefined ? undefined : left + right
  }
  const initializer = constInitializer(checker, node)
  if (initializer) return textIn(checker, initializer, seen)
  const type = checker.getTypeAtLocation(node)
  return type.isStringLiteral() ? type.value : undefined
}

/** What a const, or a property of an object a const holds, was given. */
function constInitializer(checker: ts.TypeChecker, node: ts.Node): ts.Expression | undefined {
  if (!ts.isIdentifier(node) && !ts.isPropertyAccessExpression(node)) return undefined
  let symbol = checker.getSymbolAtLocation(node)
  if (symbol && symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol)
  const declaration = symbol?.valueDeclaration
  if (!declaration) return undefined
  if (ts.isVariableDeclaration(declaration) && ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) return declaration.initializer
  if (ts.isPropertyAssignment(declaration)) return declaration.initializer
  return undefined
}

/** The prefix a router's routes take: a group's, followed through the consts that hold it; '' for a router given. */
function prefixOf(checker: ts.TypeChecker, node: ts.Expression, seen = new Set<ts.Node>()): string | undefined {
  if (seen.has(node)) return ''
  seen.add(node)
  if (ts.isParenthesizedExpression(node)) return prefixOf(checker, node.expression, seen)
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'group') {
    const outer = prefixOf(checker, node.expression.expression, seen)
    const own = node.arguments[0] && textIn(checker, node.arguments[0])
    return outer === undefined || own === undefined ? undefined : outer + own
  }
  const initializer = ts.isIdentifier(node) ? constInitializer(checker, node) : undefined
  return initializer ? prefixOf(checker, initializer, seen) : ''
}

/**
 * A context's routes do not repeat its name, unless it is its module's plural: its router already serves them under
 * `/shop/api`, so `/shop/orders` would answer at `/shop/api/shop/orders`. Every endpoint a context's files declare at
 * their API's root, `endpoint.get('/shop/orders', …)`, every group of endpoints, `group('/shop')`, and every route they
 * register, on a router or on a group, whose prefix is followed; a path is read through its consts and templates, and
 * one that cannot be read is let be.
 */
export const routeContext: TSESLint.RuleModule<'context', [{ folder?: string }]> = {
  defaultOptions: [{}],
  meta: {
    type: 'problem',
    docs: { description: "A context's routes do not repeat its name." },
    messages: {
      context: "'{{path}}' starts with /{{context}}: the router already serves a context's routes under /{{context}}/api, so write it as {{without}}.",
    },
    schema: [{ type: 'object', properties: { folder: { type: 'string' } }, additionalProperties: false }],
  },
  create(context) {
    if (context.filename.endsWith('.test.ts')) return {}
    const folder = context.options[0]?.folder
    const root = rootOf(context)
    const own = folder === undefined ? modulePlace(context.filename, root)?.context : contextOf(context.physicalFilename, real(absolute(folder, root)))
    if (!own || own === '.' || own === ROOT) return {}
    // A module named as its context's singular starts its paths with its plural: `/tasks` answers at /tasks/api/tasks.
    const module = modulePlace(context.filename, root)?.module
    if (module !== undefined && pluralsOf(module).includes(own)) return {}
    const { checker, map } = typesOf(context)
    const routers = new Set(['router'])
    const isRouter = (node: TSESTree.Expression) => {
      if (!checker || !map) return node.type === 'Identifier' && routers.has(node.name)
      const type = checker.getTypeAtLocation(map.get(node))
      return ROUTERS.has((type.aliasSymbol ?? type.getSymbol())?.getName() ?? '')
    }
    const pathOf = (node: TSESTree.CallExpression, router: TSESTree.Expression) => {
      if (!checker || !map) return textOf(node.arguments[0])
      const prefix = prefixOf(checker, map.get(router) as ts.Expression)
      const path = node.arguments[0] && textIn(checker, map.get(node.arguments[0]))
      return prefix === undefined || path === undefined ? undefined : prefix + path
    }
    return {
      'FunctionDeclaration, FunctionExpression, ArrowFunctionExpression'(node: TSESTree.FunctionLike) {
        for (const parameter of node.params) if (isRouterParameter(parameter)) routers.add(parameter.name)
      },
      CallExpression(node: TSESTree.CallExpression) {
        // An endpoint at the API's root, `endpoint.get('/shop/orders', …)`, or a group of endpoints, `group('/shop')`:
        // what a group's own verbs write is under its prefix, which is checked instead.
        const endpoint = endpointOf(node)
        const grouped = node.callee.type === 'Identifier' && node.callee.name === 'group' ? node.arguments[0] : undefined
        const at = endpoint?.root ? endpoint.at : grouped
        const written = endpoint?.root ? endpoint.path : textOf(grouped)
        if (endpoint || grouped) {
          if (at && written !== undefined && (written === `/${own}` || written.startsWith(`/${own}/`))) {
            context.report({ node: at, messageId: 'context', data: { path: written, context: own, without: written.slice(own.length + 1) || '/' } })
          }
          return
        }
        const { callee } = node
        if (!isDotted(callee)) return
        // Without types, a group's prefix is checked in the stead of its routes, which it cannot follow.
        if (!METHODS.has(callee.property.name) && (checker || callee.property.name !== 'group')) return
        if (!node.arguments[0] || !isRouter(callee.object)) return
        const path = pathOf(node, callee.object)
        if (path !== `/${own}` && !path?.startsWith(`/${own}/`)) return
        context.report({ node: node.arguments[0], messageId: 'context', data: { path, context: own, without: path.slice(own.length + 1) || '/' } })
      },
    }
  },
}
