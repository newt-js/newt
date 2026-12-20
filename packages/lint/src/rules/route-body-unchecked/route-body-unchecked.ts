import { ASTUtils }     from '@typescript-eslint/utils'
import { TSESLint }     from '@typescript-eslint/utils'
import { TSESTree }     from '@typescript-eslint/utils'
// --------------------------------------------------------
import { endpointOf }   from '../../ast/ast'
import { isApiFile }    from '../../ast/ast'
import { isDotted }     from '../../ast/ast'
import { keyOf }        from '../../ast/ast'
import { nodes }        from '../../ast/ast'
import type { Context } from '../../paths/paths'

const FUNCTIONS = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration'])

/** Whether `name`, where `node` is, is the first parameter of the nearest function around it: the handler's request. */
function isRequest(context: Context, node: TSESTree.Node, name: string): boolean {
  let fn = node.parent
  while (fn && !FUNCTIONS.has(fn.type)) fn = fn.parent
  const first = (fn as TSESTree.FunctionLike | undefined)?.params[0]
  if (first?.type !== 'Identifier') return false
  const variable = ASTUtils.findVariable(context.sourceCode.getScope(node), name)
  return variable?.defs.some(def => def.type === TSESLint.Scope.DefinitionType.Parameter && def.name === first) ?? false
}

/** `request.json()` or `await request.json()`, whatever the handler calls its request. What an upstream call answered is not one. */
function isBody(context: Context, node: TSESTree.Node | null | undefined): boolean {
  const call = node?.type === 'AwaitExpression' ? node.argument : node
  if (call?.type !== 'CallExpression' || call.arguments.length !== 0) return false
  const { callee } = call
  return isDotted(callee, 'json') && callee.object.type === 'Identifier' && isRequest(context, call, callee.object.name)
}

/** A type that says something of the body: anything but `unknown`. */
const claims = (type: TSESTree.TypeNode | undefined): type is TSESTree.TypeNode => type !== undefined && type.type !== 'TSUnknownKeyword'

/** What a handler of an endpoint calls its request: `request` of `({ request })`, or `input.request` of `(input)`. */
function isEndpointRequest(handler: TSESTree.FunctionLike, node: TSESTree.Node): boolean {
  const [first] = handler.params
  if (first?.type === 'Identifier') {
    return isDotted(node, 'request') && node.object.type === 'Identifier' && node.object.name === first.name
  }
  if (first?.type !== 'ObjectPattern' || node.type !== 'Identifier') return false
  return first.properties.some(each => each.type === 'Property' && keyOf(each) === 'request' && each.value.type === 'Identifier' && each.value.name === node.name)
}

/** Where an endpoint's handler reads its request's body as JSON itself: `request.json()` or `bodyOf(request)`. */
function* jsonReads(handler: TSESTree.FunctionLike): Generator<TSESTree.CallExpression> {
  for (const node of nodes(handler.body)) {
    if (node.type !== 'CallExpression') continue
    const { callee } = node
    const read = isDotted(callee, 'json') && node.arguments.length === 0 ? callee.object
      : callee.type === 'Identifier' && callee.name === 'bodyOf' ? node.arguments[0] : undefined
    if (read && isEndpointRequest(handler, read)) yield node
  }
}

/**
 * An endpoint's JSON body is parsed by its `body` schema, which its handler gets as `body`, and its clients type theirs
 * by: in a `*.api.ts`, `endpoint.post(…, { handler: ({ request }) => … request.json() … })` without `body` reads it
 * unchecked, and untyped for its clients. A form or text body (`request.formData()`, `request.text()`) is read as it is.
 */
function endpointBodies(context: Context): TSESLint.RuleListener {
  return {
    CallExpression(node) {
      const spec = endpointOf(node)?.spec
      const properties = spec?.properties ?? []
      // A spec spread from elsewhere may give it its body.
      if (!spec || properties.some(each => each.type !== 'Property' || keyOf(each) === 'body')) return
      const handler = (properties as TSESTree.Property[]).find(each => keyOf(each) === 'handler')?.value
      if (handler?.type !== 'ArrowFunctionExpression' && handler?.type !== 'FunctionExpression') return
      for (const read of jsonReads(handler)) context.report({ node: read, messageId: 'endpointBody' })
    },
  }
}

/**
 * A route hands the body to a use case as it came, and the use case parses it: in a
 * `*.routes.ts`, `await request.json() as X` (or `<X>`, or `const body: X = await
 * request.json()`) says the body is an X before anything checked it, so a use case that
 * forgot to parse would get it unchecked, and the compiler would not tell.
 */
export const routeBodyUnchecked: TSESLint.RuleModule<'body' | 'endpointBody'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A route passes the body to a use case as it came; it never asserts its type.' },
    messages: {
      body: "The body is not {{type}} until something parses it: pass `await bodyOf(request)` as it came to a use case typed with its input, which parses it with that input's schema.",
      endpointBody: "This endpoint reads its JSON body by itself, unchecked and untyped for its clients: give it `body: <the use case's input schema>` and take `body` from its handler's input, parsed.",
    },
    schema: [],
  },
  create(context) {
    if (isApiFile(context.filename)) return endpointBodies(context)
    if (!context.filename.endsWith('.routes.ts')) return {}
    const report = (node: TSESTree.Node, type: TSESTree.TypeNode) => context.report({ node, messageId: 'body', data: { type: context.sourceCode.getText(type) } })
    const asserted = (node: TSESTree.TSAsExpression | TSESTree.TSTypeAssertion) => {
      if (isBody(context, node.expression) && claims(node.typeAnnotation)) report(node, node.typeAnnotation)
    }
    return {
      TSAsExpression: asserted,
      TSTypeAssertion: asserted,
      VariableDeclarator(node) {
        const type = node.id.typeAnnotation?.typeAnnotation
        if (isBody(context, node.init) && claims(type)) report(node, type)
      },
    }
  },
}
