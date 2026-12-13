import { default as ts } from 'typescript'

/** Where a page is registered in its context's pages: its line, and what newt says of it when it could not tell. */
export type PageRegistration = { line: string, warning?: string, guardedBy?: string }

type Group = { name: string, prefix: string }

/** `<router>.group('<prefix>', { middleware, … })`: a group behind a middleware, as a guard is. */
function guardedGroup(node: ts.Expression | undefined, router: string): string | undefined {
  if (!node || !ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return undefined
  const { expression, name } = node.expression
  const [prefix, options] = node.arguments
  if (!ts.isIdentifier(expression) || expression.text !== router || name.text !== 'group') return undefined
  if (!prefix || !ts.isStringLiteralLike(prefix) || !options || !ts.isObjectLiteralExpression(options)) return undefined
  const guarded = options.properties.some(each => (ts.isPropertyAssignment(each) || ts.isShorthandPropertyAssignment(each)) && ts.isIdentifier(each.name) && each.name.text === 'middleware')
  return guarded ? prefix.text : undefined
}

/**
 * The line that registers a page in `register<Context>Pages`, at its path: inside the one group behind a middleware,
 * a guard, that holds every page registered so far, as `app.group('/invoices')`, so the page is guarded as they are;
 * on the router, `router.group('/invoices')`, when there is no such group. When newt cannot tell, groups behind a
 * middleware and pages outside them, or more than one, it registers it on the router, and says it is guarded by none.
 */
export function pageRegistration(code: string, register: string, page: string, path: string, file: string): PageRegistration {
  const at = path === '/' ? '' : path
  const call = (on: string, prefix: string) => `  ${page}(${on}.group('${prefix}'))`
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const declared = source.statements.find((each): each is ts.FunctionDeclaration => ts.isFunctionDeclaration(each) && each.name?.text === register)
  const parameter = declared?.parameters[0]?.name
  const router = parameter && ts.isIdentifier(parameter) ? parameter.text : 'router'
  const statements: readonly ts.Statement[] = declared?.body?.statements ?? []
  const groups: Group[] = statements.filter((each): each is ts.VariableStatement => ts.isVariableStatement(each)).flatMap(each => each.declarationList.declarations.flatMap((one: ts.VariableDeclaration) => {
    const prefix = guardedGroup(one.initializer, router)
    return prefix !== undefined && ts.isIdentifier(one.name) ? [{ name: one.name.text, prefix }] : []
  }))
  if (groups.length === 0) return { line: call(router, at) }
  // What each page registered so far is registered on: `app` of `registerContactsPage(app.group('/contacts'))`.
  const holders = statements.flatMap((each) => {
    if (!ts.isExpressionStatement(each) || !ts.isCallExpression(each.expression)) return []
    const { expression, arguments: [given] } = each.expression
    if (!ts.isIdentifier(expression) || !/^register\w+Page$/.test(expression.text)) return []
    const on = given && ts.isCallExpression(given) && ts.isPropertyAccessExpression(given.expression) && ts.isIdentifier(given.expression.expression) ? given.expression.expression.text : undefined
    return [on ?? '']
  })
  const [only] = groups
  const holds = groups.length === 1 && holders.every(each => each === only!.name) && (only!.prefix === '' || at === only!.prefix || at.startsWith(`${only!.prefix}/`))
  if (holds) return { line: call(only!.name, at.slice(only!.prefix.length)), guardedBy: only!.name }
  const names = groups.map(each => each.name).join(', ')
  return {
    line: call(router, at),
    warning: `${file} has pages behind a guard (${names}), and newt could not tell which one ${page} goes in, so it registered it on ${router}, guarded by none: anyone may open it. If not anyone may, move its line into one of them, as ${groups[0]!.name}.group('…')`,
  }
}
