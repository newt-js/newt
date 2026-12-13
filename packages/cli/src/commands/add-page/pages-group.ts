import { default as ts } from 'typescript'

/** Where a page is registered in its context's pages: its line, what newt says of it when it could not tell, and the guarded group it went in. */
export type PageRegistration = { line: string, warning?: string, guardedBy?: string }

/** `<on>.group('<literal>')`, and no more: a group with no options of its own. Its prefix, or undefined. */
function plainGroup(node: ts.Expression | undefined, on: string): string | undefined {
  if (!node || !ts.isCallExpression(node) || node.arguments.length !== 1 || !ts.isPropertyAccessExpression(node.expression)) return undefined
  const { expression, name } = node.expression
  const [prefix] = node.arguments
  return ts.isIdentifier(expression) && expression.text === on && name.text === 'group' && ts.isStringLiteralLike(prefix!) ? prefix.text : undefined
}

/** `<router>.group('<literal>', { middleware: … })`, written as it is, middleware and nothing spread: its prefix, or undefined. */
function guardedGroup(node: ts.Expression | undefined, router: string): string | undefined {
  if (!node || !ts.isCallExpression(node) || node.arguments.length !== 2 || !ts.isPropertyAccessExpression(node.expression)) return undefined
  const { expression, name } = node.expression
  const [prefix, options] = node.arguments
  if (!ts.isIdentifier(expression) || expression.text !== router || name.text !== 'group' || !ts.isStringLiteralLike(prefix!)) return undefined
  if (!ts.isObjectLiteralExpression(options!) || options.properties.some(ts.isSpreadAssignment)) return undefined
  const named = (each: ts.ObjectLiteralElementLike) => (ts.isPropertyAssignment(each) || ts.isShorthandPropertyAssignment(each)) && ts.isIdentifier(each.name) && each.name.text === 'middleware'
  return options.properties.some(named) ? prefix.text : undefined
}

/** Every `register<Page>Page(…)` of a file, wherever it is: the argument each is given. */
function pageCalls(source: ts.SourceFile): Array<ts.Expression | undefined> {
  const calls: Array<ts.Expression | undefined> = []
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && /^register\w+Page$/.test(node.expression.text)) calls.push(node.arguments[0])
    ts.forEachChild(node, visit)
  }
  visit(source)
  return calls
}

/** Whether a file makes a group with options of its own, a middleware maybe, anywhere: `x.group('…', options)`. */
function groupsWithOptions(source: ts.SourceFile): boolean {
  let found = false
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'group' && node.arguments.length > 1) found = true
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/**
 * The line that registers a page in `register<Context>Pages`, at its path. On the router, `router.group('/invoices')`,
 * when every page registered so far is so, with no group of options of its own, nor one with a middleware. Inside the
 * group behind a middleware, a guard, when the function is one such group, `const app = router.group('', { middleware
 * })`, and every page in it, `registerContactsPage(app.group('/contacts'))`: guarded as they are. Anything else newt
 * cannot read for sure: it registers it on the router, and says it is guarded by none, and how to move it.
 */
export function pageRegistration(code: string, register: string, page: string, path: string, file: string): PageRegistration {
  const at = path === '/' ? '' : path
  const call = (on: string, prefix: string) => `  ${page}(${on}.group('${prefix}'))`
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const declared = source.statements.find((each): each is ts.FunctionDeclaration => ts.isFunctionDeclaration(each) && each.name?.text === register)
  const parameter = declared?.parameters[0]?.name
  const router = parameter && ts.isIdentifier(parameter) ? parameter.text : 'router'
  const unguarded = (why: string): PageRegistration => ({
    line: call(router, at),
    warning: `${file} ${why}, so newt registered ${page} on ${router}, guarded by none: anyone may open it. If not anyone may, move its line into the group of its guard, as app.group('${at}') under const app = ${router}.group('', { middleware: signedIn })`,
  })
  const calls = pageCalls(source)
  if (code.trim() === '' || (declared && calls.every(each => plainGroup(each, router) !== undefined) && !groupsWithOptions(source))) {
    return { line: call(router, at) }
  }
  if (!declared?.body) return unguarded(`has no function ${register}(router) newt can read`)
  // The one group behind a middleware, of the function's own statements, that every page is registered in, and in nothing else.
  const statements: readonly ts.Statement[] = declared.body.statements
  const groups = statements.flatMap(each => (ts.isVariableStatement(each) ? each.declarationList.declarations : []).flatMap((one) => {
    const prefix = guardedGroup(one.initializer, router)
    return prefix !== undefined && ts.isIdentifier(one.name) ? [{ name: one.name.text, prefix }] : []
  }))
  const [only] = groups
  const topLevel = statements.filter(each => ts.isExpressionStatement(each) && ts.isCallExpression(each.expression) && ts.isIdentifier(each.expression.expression)
    && /^register\w+Page$/.test(each.expression.expression.text)).length
  const inIt = only !== undefined && groups.length === 1 && topLevel === calls.length && calls.every(each => plainGroup(each, only.name) !== undefined)
  const under = only !== undefined && (only.prefix === '' || at === only.prefix || at.startsWith(`${only.prefix}/`))
  // Its middleware given once, in that group alone.
  const once = only !== undefined && (code.match(/\.group\(/g) ?? []).length - calls.length === 1
  if (inIt && under && once) return { line: call(only.name, at.slice(only.prefix.length)), guardedBy: only.name }
  return unguarded('registers its pages in a way newt cannot tell is behind a guard or not')
}
