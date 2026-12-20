import { ASTUtils } from '@typescript-eslint/utils'
import { TSESLint } from '@typescript-eslint/utils'
import { TSESTree } from '@typescript-eslint/utils'

/** The package an application imports newt from. */
export const CORE = '@newt-js/core'

/** Whether an import comes from newt: `@newt-js/core`, or one of its entry points (`@newt-js/core/http`). */
function fromNewt(source: string): boolean {
  return source === CORE || source.startsWith(`${CORE}/`)
}

/**
 * Whether the import or re-export whose path is `source` brings only types: `import type`,
 * every name marked `type`, `export type`, `import('…')` as a type, `import type x = require('…')`.
 */
export function isTypeOnly(source: TSESTree.Node): boolean {
  const parent = source.parent
  if (parent?.type === 'TSImportType') return true
  if (parent?.type === 'TSExternalModuleReference') return parent.parent.type === 'TSImportEqualsDeclaration' && parent.parent.importKind === 'type'
  if (parent?.type === 'ExportAllDeclaration') return parent.exportKind === 'type'
  if (parent?.type === 'ExportNamedDeclaration') {
    return parent.exportKind === 'type' || (parent.specifiers.length > 0 && parent.specifiers.every(each => each.exportKind === 'type'))
  }
  if (parent?.type !== 'ImportDeclaration') return false
  if (parent.importKind === 'type') return true
  return parent.specifiers.length > 0 && parent.specifiers.every(each => each.type === 'ImportSpecifier' && each.importKind === 'type')
}

/** Every node under `node`, itself included: it walks what holds a `type`, as ESLint's visitor keys would. */
export function* nodes(node: TSESTree.Node | null | undefined): Generator<TSESTree.Node> {
  if (!node || typeof node.type !== 'string') return
  yield node
  for (const [key, value] of Object.entries(node)) {
    if (key === 'parent') continue
    if (Array.isArray(value)) {
      for (const each of value) yield* nodes(each as TSESTree.Node)
    } else if (value && typeof (value as { type?: unknown }).type === 'string') {
      yield* nodes(value as TSESTree.Node)
    }
  }
}

const TYPED = new Set(['TSAsExpression', 'TSSatisfiesExpression', 'TSTypeAssertion', 'TSNonNullExpression'])

/** A value without what only TypeScript sees around it: `'handler' as const`, `<const>'handler'` and `'handler'!` are `'handler'`. */
export function unwrap(node: TSESTree.Node | undefined): TSESTree.Node | undefined {
  return node && TYPED.has(node.type) ? unwrap((node as TSESTree.TSAsExpression).expression) : node
}

/** The string a value is written as: a string, or a template with nothing in it; else `undefined`. */
export function textOf(node: TSESTree.Node | undefined): string | undefined {
  const value = unwrap(node)
  if (value?.type === 'Literal') return typeof value.value === 'string' ? value.value : undefined
  return value?.type === 'TemplateLiteral' && value.expressions.length === 0 ? value.quasis[0]?.value.cooked ?? undefined : undefined
}

/** The names newt's `exported` goes by in a file: itself, and `Base` for `import { Module as Base }`. */
export function importedAs(program: TSESTree.Program, exported: string): Set<string> {
  const names = new Set([exported])
  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration' || !fromNewt(statement.source.value)) continue
    for (const specifier of statement.specifiers) {
      const imported = specifier.type === 'ImportSpecifier' ? specifier.imported : undefined
      if (imported && (imported.type === 'Identifier' ? imported.name : imported.value) === exported) names.add(specifier.local.name)
    }
  }
  return names
}

/** `x.name`, written with a dot: `this.deps`, `orders.fulfil`; and of that `name`, when it is given. */
export function isDotted(node: TSESTree.Node | null | undefined, name?: string): node is TSESTree.MemberExpression & { property: TSESTree.Identifier } {
  return node?.type === 'MemberExpression' && !node.computed && node.property.type === 'Identifier' && (name === undefined || node.property.name === name)
}

/** `Module`, `core.Module`, or a name newt's `exported` is imported under (in `names`): one of newt's, as the code names it. */
function namesNewt(node: TSESTree.Node | null, names: Set<string>, exported: string): boolean {
  return node?.type === 'Identifier' ? names.has(node.name) : isDotted(node, exported)
}

/** Whether a class extends newt's `exported` (`Module`, `Entity`), as `namesNewt` reads it. */
export function extendsNewt(node: TSESTree.ClassDeclaration | TSESTree.ClassExpression, names: Set<string>, exported: string): boolean {
  return namesNewt(node.superClass, names, exported)
}

/** Whether a decorator is newt's `exported` (`@UseCase`, `@Flow`), called or not, as `namesNewt` reads it. */
export function isDecorator(decorator: TSESTree.Decorator, names: Set<string>, exported: string): boolean {
  return namesNewt(decorator.expression.type === 'CallExpression' ? decorator.expression.callee : decorator.expression, names, exported)
}

/** Whether a member is private or protected, by its keyword or by `#`. */
export function isHidden(member: TSESTree.MethodDefinition | TSESTree.PropertyDefinition): boolean {
  return member.accessibility === 'private' || member.accessibility === 'protected' || member.key.type === 'PrivateIdentifier'
}

/** A parameter's name and its type as written, through a default (`page = …`) and a parameter property; a pattern has no name. */
export function parameterOf(parameter: TSESTree.Parameter): { name: string | null, node: TSESTree.Node, type: TSESTree.TypeNode | undefined } {
  const inner = parameter.type === 'TSParameterProperty' ? parameter.parameter : parameter
  const binding = inner.type === 'AssignmentPattern' ? inner.left : inner
  const type = 'typeAnnotation' in binding ? binding.typeAnnotation?.typeAnnotation : undefined
  return { name: binding.type === 'Identifier' ? binding.name : null, node: binding, type }
}

/** The name of the type a reference names (`Pick` for `Pick<…>`, `OrderDTO` for `m.OrderDTO`). */
export function referenced(node: TSESTree.Node): string | undefined {
  if (node.type !== 'TSTypeReference') return undefined
  const name = node.typeName
  if (name.type === 'Identifier') return name.name
  return name.type === 'TSQualifiedName' ? name.right.name : undefined
}

/** The name of a key in an object or a class, written as a name or as a literal. */
export function keyOf(property: { key: TSESTree.Node }): string | null {
  if (property.key.type === 'Identifier') return property.key.name
  return property.key.type === 'Literal' ? String(property.key.value) : null
}

/**
 * What a value is: itself, or, for a name, what the `const` it names was given in its file (`const spec = { … }`).
 * `undefined` for a name it cannot follow.
 */
export function constOf(context: Readonly<TSESLint.RuleContext<string, readonly unknown[]>>, node: TSESTree.Node | undefined): TSESTree.Node | undefined {
  const value = unwrap(node)
  if (value?.type !== 'Identifier') return value
  const variable = ASTUtils.findVariable(context.sourceCode.getScope(value), value.name)
  const def = variable?.defs.length === 1 ? variable.defs[0]?.node : undefined
  return def?.type === 'VariableDeclarator' && def.parent.kind === 'const' ? unwrap(def.init ?? undefined) : undefined
}

/** The verbs an endpoint is written with: `endpoint.get('/contacts', …)`, or a group's, `item.get('/notes', …)`. */
const VERBS = new Set(['get', 'post', 'put', 'patch', 'delete'])

/**
 * An endpoint of an API, `endpoint.patch('/contacts/:id', { … })` or a group's `item.get('/notes', { … })`: its method,
 * its path, the node that writes it, what it says of itself (written in place, or in a `const` of its file when
 * `context` is given), and whether it is at the API's root (`endpoint.…`),
 * where its path is the whole of it. `null` for any other call: a router's route takes a function, not an object
 * with its `handler`.
 */
export function endpointOf(node: TSESTree.CallExpression, context?: Readonly<TSESLint.RuleContext<string, readonly unknown[]>>): { method: string, path: string, at: TSESTree.Node, spec: TSESTree.ObjectExpression, root: boolean } | null {
  const { callee } = node
  if (!isDotted(callee) || !VERBS.has(callee.property.name)) return null
  const at = node.arguments[0]
  const path = textOf(at)
  const spec = context ? constOf(context, node.arguments[1]) : unwrap(node.arguments[1])
  if (!at || !path?.startsWith('/') || spec?.type !== 'ObjectExpression') return null
  const said = spec.properties.some(each => each.type === 'SpreadElement' || (each.type === 'Property' && keyOf(each) === 'handler'))
  if (!said) return null
  const root = callee.object.type === 'Identifier' && callee.object.name === 'endpoint'
  return { method: callee.property.name, path, at, spec, root }
}

/** Whether a file is where endpoints are declared: a module's `<module>.api.ts`, or its context's `<context>.api.ts`. */
export function isApiFile(filename: string): boolean {
  return filename.endsWith('.api.ts')
}
