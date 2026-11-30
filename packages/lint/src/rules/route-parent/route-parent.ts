import { TSESLint }    from '@typescript-eslint/utils'
import { TSESTree }    from '@typescript-eslint/utils'
import { readdirSync } from 'node:fs'
import { posix }       from 'node:path'
// --------------------------------------------------------
import { textOf }      from '../../ast/ast'
import { camelCase }   from '../../paths/paths'
import { modulePlace } from '../../paths/paths'
import { real }        from '../../paths/paths'
import { rootOf }      from '../../paths/paths'
import { slashed }     from '../../paths/paths'

/** What gives a router or a group a path. */
const METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'group'])

/** The paths a module may have, by English's rules; one with another plural is let be. */
function pathsOf(module: string): string[] {
  return [`${module}s`, `${module}es`, module.replace(/y$/, 'ies')]
}

/** The folders of a context's modules; none when they cannot be read. */
function modulesIn(folder: string): string[] {
  try {
    return readdirSync(folder, { withFileTypes: true }).filter(each => each.isDirectory()).map(each => each.name)
  } catch {
    return []
  }
}

/**
 * A route under one thing of another module (`/folders/:id/notes`, of `note`) hangs from that module's group,
 * `deps.folder.routes.one.get('/notes', …)`, instead of writing its path again. In a `*.routes.ts`, a path whose first
 * segment is another module's of its context, and the second a param.
 */
export const routeParent: TSESLint.RuleModule<'parent'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: "A route under another module's hangs from that module's group." },
    messages: {
      parent: "'{{path}}' is under {{module}}, another module: hang it from its group, deps.{{module}}.routes.one, instead of writing its path again.",
    },
    schema: [],
  },
  create(context) {
    const file = real(slashed(context.physicalFilename))
    const own = modulePlace(file, rootOf(context))
    if (!own || own.inside !== `${own.module}.routes.ts`) return {}
    const others = modulesIn(posix.dirname(posix.dirname(file))).filter(module => module !== own.module)
    const ofItself = pathsOf(own.module)
    return {
      CallExpression(node: TSESTree.CallExpression) {
        const { callee } = node
        if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier' || !METHODS.has(callee.property.name)) return
        const path = textOf(node.arguments[0])
        const segment = path && /^\/([^/:]+)\/:/.exec(path)?.[1]
        if (!segment || ofItself.includes(segment)) return
        const module = others.find(other => pathsOf(other).includes(segment))
        if (module) context.report({ node: node.arguments[0]!, messageId: 'parent', data: { path, module: camelCase(module) } })
      },
    }
  },
}
