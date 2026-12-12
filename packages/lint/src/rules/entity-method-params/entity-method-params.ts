import { TSESLint }    from '@typescript-eslint/utils'
import { TSESTree }    from '@typescript-eslint/utils'
// --------------------------------------------------------
import { parameterOf } from '../../ast/ast'
import { modulePlace } from '../../paths/paths'
import { pascalCase }  from '../../paths/paths'
import { rootOf }      from '../../paths/paths'

/** The name of the type a reference names (`Pick` for `Pick<…>`, `OrderDTO` for `m.OrderDTO`). */
function referenced(node: TSESTree.Node): string | undefined {
  if (node.type !== 'TSTypeReference') return undefined
  const name = node.typeName
  if (name.type === 'Identifier') return name.name
  return name.type === 'TSQualifiedName' ? name.right.name : undefined
}

/** The names a type refers to, but not inside an object written in place: `{ customer: CustomerDTO }` names none. */
function* names(node: TSESTree.Node): Generator<string> {
  if (node.type === 'TSTypeLiteral') return
  const name = referenced(node)
  if (name) yield name
  for (const [key, value] of Object.entries(node)) {
    if (key === 'parent') continue
    for (const each of Array.isArray(value) ? value : [value]) {
      if (each && typeof (each as { type?: unknown }).type === 'string') yield* names(each as TSESTree.Node)
    }
  }
}

/** Whether each field of the object, and its closing brace, starts a line of its own. */
function oneByLine(literal: TSESTree.TSTypeLiteral): boolean {
  const lines = [literal.loc.start.line, ...literal.members.map(member => member.loc.start.line), literal.loc.end.line]
  return lines.every((line, index) => index === 0 || line > lines[index - 1]!)
}

/**
 * An entity takes its own words, written in place: in a module's `<m>.ts`, no method of its
 * class takes a type of the contract (one whose name ends with `DTO` or `Input`), what crosses the use cases, nor a
 * `…Props` type: it takes the object it needs, `{ name: string }`, written where it is taken.
 * A field of that object may be a DTO. With two fields or more, each goes on a line of its
 * own, which it fixes. Its constructor and `fromDTO`, which read it back from
 * its row, are the exceptions.
 */
export const entityMethodParams: TSESLint.RuleModule<'dto' | 'props' | 'lines'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    fixable: 'whitespace',
    docs: { description: 'An entity takes the object it needs, written in place, never a DTO.' },
    messages: {
      dto: "'{{method}}' of {{entity}} takes '{{name}}', a type of the module's contract: an entity takes its own words. Write the object it needs in place, `{ … }`, even when it says the same.",
      props: "'{{method}}' of {{entity}} takes '{{name}}': write the object it needs in place, `{ … }`, without a type of its own.",
      lines: "'{{method}}' of {{entity}} takes an object of several fields: put each on a line of its own.",
    },
    schema: [],
  },
  create(context) {
    const place = modulePlace(context.filename, rootOf(context))
    if (!place || place.inside !== `${place.module}.ts`) return {}
    const entity = pascalCase(place.module)
    return {
      'ClassBody > MethodDefinition'(member: TSESTree.MethodDefinition) {
        if (member.kind !== 'method' || member.accessibility === 'private' || member.key.type !== 'Identifier' || member.key.name === 'fromDTO') return
        const method = member.key.name
        for (const parameter of member.value.params) {
          const { node, type } = parameterOf(parameter)
          if (!type) continue
          if (type.type === 'TSTypeLiteral' && type.members.length > 1 && !oneByLine(type)) {
            const literal = type
            const indent = ' '.repeat(member.loc.start.column)
            const fields = literal.members.map(field => `${indent}  ${context.sourceCode.getText(field).replace(/[,;]$/, '')},`)
            context.report({
              node: literal,
              messageId: 'lines',
              data: { method, entity },
              fix: fixer => fixer.replaceText(literal, `{\n${fields.join('\n')}\n${indent}}`),
            })
          }
          const all = [...names(type)]
          const dto = all.find(name => /(?:DTO|Input)$/.test(name))
          if (dto) {
            context.report({ node, messageId: 'dto', data: { method, entity, name: dto } })
            continue
          }
          const props = all.find(name => name.endsWith('Props'))
          if (props) context.report({ node, messageId: 'props', data: { method, entity, name: props } })
        }
      },
    }
  },
}
