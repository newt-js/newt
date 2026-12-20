import { TSESLint }    from '@typescript-eslint/utils'
import { TSESTree }    from '@typescript-eslint/utils'
import { readdirSync } from 'node:fs'
import { posix }       from 'node:path'
// --------------------------------------------------------
import { endpointOf }  from '../../ast/ast'
import { isDotted }    from '../../ast/ast'
import { textOf }      from '../../ast/ast'
import { camelCase }   from '../../paths/paths'
import { modulePlace } from '../../paths/paths'
import { pluralsOf }   from '../../paths/paths'
import { real }        from '../../paths/paths'
import { rootOf }      from '../../paths/paths'
import { slashed }     from '../../paths/paths'

/** What gives a router or a group a path. */
const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'group'])

/** The folders of a context's modules; none when they cannot be read. */
function modulesIn(folder: string): string[] {
  try {
    return readdirSync(folder, { withFileTypes: true }).filter(each => each.isDirectory()).map(each => each.name)
  } catch {
    return []
  }
}

/**
 * A route under one thing of another module (`/folders/:id/notes`, of `note`) hangs from that module's group instead
 * of writing its path again. In a `<m>.api.ts`, an endpoint at the API's root or a group whose path starts with another
 * module's of its context hangs from that module's `api.item` (`/folders/:folderId/notes`) or `api.collection`
 * (`/folders/shared`): `deps.folder.api.item.get('/notes', …)`. In a `*.routes.ts`, a path whose first segment is
 * another module's, and the second a param, hangs from `deps.folder.routes.one`.
 */
export const routeParent: TSESLint.RuleModule<'parent' | 'apiParent'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: "A route under another module's hangs from that module's group." },
    messages: {
      parent: "'{{path}}' is under {{module}}, another module: hang it from its group, deps.{{module}}.routes.one, instead of writing its path again.",
      apiParent: "'{{path}}' is under {{module}}, another module: write it on its group, deps.{{module}}.api.{{group}} ({{prefix}}), with the rest of its path, instead of writing that path again.",
    },
    schema: [],
  },
  create(context) {
    const file = real(slashed(context.physicalFilename))
    const own = modulePlace(file, rootOf(context))
    if (!own || (own.inside !== `${own.module}.routes.ts` && own.inside !== `${own.module}.api.ts`)) return {}
    const others = modulesIn(posix.dirname(posix.dirname(file))).filter(module => module !== own.module)
    const ofItself = pluralsOf(own.module)
    if (own.inside === `${own.module}.api.ts`) {
      return {
        CallExpression(node: TSESTree.CallExpression) {
          // An endpoint at the API's root, or a group: a group's own verbs write under its prefix, checked instead.
          const endpoint = endpointOf(node, context)
          const grouped = node.callee.type === 'Identifier' && node.callee.name === 'group' ? node.arguments[0] : undefined
          const at = endpoint?.root ? endpoint.at : grouped
          const path = textOf(at)
          const found = path && /^\/([^/:]+)\/([^/]+)/.exec(path)
          if (!at || !found || ofItself.includes(found[1]!)) return
          const module = others.find(other => pluralsOf(other).includes(found[1]!))
          if (!module) return
          const item = found[2]!.startsWith(':')
          const prefix = item ? `/${found[1]}/${found[2]}` : `/${found[1]}`
          context.report({ node: at, messageId: 'apiParent', data: { path, module: camelCase(module), group: item ? 'item' : 'collection', prefix } })
        },
      }
    }
    return {
      CallExpression(node: TSESTree.CallExpression) {
        const { callee } = node
        if (!isDotted(callee) || !METHODS.has(callee.property.name)) return
        const path = textOf(node.arguments[0])
        const segment = path && /^\/([^/:]+)\/:/.exec(path)?.[1]
        if (!segment || ofItself.includes(segment)) return
        const module = others.find(other => pluralsOf(other).includes(segment))
        if (module) context.report({ node: node.arguments[0]!, messageId: 'parent', data: { path, module: camelCase(module) } })
      },
    }
  },
}
