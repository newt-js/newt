import { TSESLint }    from '@typescript-eslint/utils'
import { TSESTree }    from '@typescript-eslint/utils'
// --------------------------------------------------------
import { parameterOf } from '../../ast/ast'

/** The reads by criteria, and `get` by id: never by text. */
const BY_CRITERIA = new Set(['count', 'find', 'get', 'paginate'])

/** The name of the type a parameter is written with, when it is a plain reference (`SearchText`). */
function typeName(type: TSESTree.TypeNode | undefined): string | undefined {
  return type?.type === 'TSTypeReference' && type.typeName.type === 'Identifier' ? type.typeName.name : undefined
}

/**
 * A module reads in five ways, the same in every module: `find(criteria, sort?)`, the
 * list; `get(id)`, one by its id or a `NotFound`; `paginate(criteria, page, sort?)`, by pages;
 * `count(criteria)`, how many; and `search(text, page)`, by text, always by pages. In a
 * `*.module.ts`, `find`, `get`, `paginate` and `count` take no text (a parameter named `text`,
 * or a `SearchText`), `count` takes exactly `(criteria)`, and `search` exactly `(text, page)`.
 */
export const useCaseReads: TSESLint.RuleModule<'text' | 'search' | 'count'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'find, paginate and count read by criteria, get by id; count takes (criteria); search reads by text, (text, page).' },
    messages: {
      text: "'{{method}}' never reads by text: a search by text is `search(text, page)`.",
      search: "'search' takes exactly `(text, page)`: the text, a `SearchText`, and a `PageRequest`. Criteria and an order are `find`'s and `paginate`'s.",
      count: "'count' takes exactly `(criteria)`: the module's filter, as `find` takes it. It tells how many; to count by a field, count each value.",
    },
    schema: [],
  },
  create(context) {
    if (!context.filename.endsWith('.module.ts')) return {}
    return {
      'ClassBody > MethodDefinition'(member: TSESTree.MethodDefinition) {
        if (member.kind !== 'method' || member.static || member.accessibility === 'private' || member.accessibility === 'protected' || member.key.type !== 'Identifier') return
        const method = member.key.name
        const parameters = member.value.params.map(parameterOf)
        if (BY_CRITERIA.has(method)) {
          const text = parameters.find(each => each.name === 'text' || typeName(each.type) === 'SearchText')
          if (text) context.report({ node: text.node, messageId: 'text', data: { method } })
          else if (method === 'count' && (parameters.length !== 1 || parameters[0]?.name !== 'criteria')) context.report({ node: member.key, messageId: 'count' })
          return
        }
        if (method === 'search') {
          const [text, page] = parameters
          if (parameters.length !== 2 || text?.name !== 'text' || page?.name !== 'page') context.report({ node: member.key, messageId: 'search' })
        }
      },
    }
  },
}
