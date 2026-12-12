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

/**
 * An entity takes its own words, written in place: in a module's `<m>.ts`, no method of its
 * class takes a DTO (a type whose name ends with `DTO`), the contract of the use cases, nor a
 * `…Props` type: it takes the object it needs, `{ name: string }`, written where it is taken.
 * A field of that object may be a DTO. Its constructor and `fromDTO`, which read it back from
 * its row, are the exceptions.
 */
export const entityMethodParams: TSESLint.RuleModule<'dto' | 'props'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'An entity takes the object it needs, written in place, never a DTO.' },
    messages: {
      dto: "'{{method}}' of {{entity}} takes '{{name}}', a DTO: an entity takes its own words. Write the object it needs in place, `{ … }`, even when it says the same.",
      props: "'{{method}}' of {{entity}} takes '{{name}}': write the object it needs in place, `{ … }`, without a type of its own.",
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
          const all = [...names(type)]
          const dto = all.find(name => name.endsWith('DTO'))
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
