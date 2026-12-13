import { TSESLint }        from '@typescript-eslint/utils'
import { readdirSync }     from 'node:fs'
import { posix }           from 'node:path'
// --------------------------------------------------------
import { ROOT }            from '../../paths/paths'
import { absolute }        from '../../paths/paths'
import { contextOf }       from '../../paths/paths'
import { importsOf }       from '../../paths/paths'
import { keptBy }          from '../../paths/paths'
import { real }            from '../../paths/paths'
import { relativeImports } from '../../paths/paths'
import { resolved }        from '../../paths/paths'
import { rootOf }          from '../../paths/paths'
import { slashed }         from '../../paths/paths'

/** Every context, each with the contexts it uses. */
export type Uses = Record<string, string[]>

/** That `uses` says a tree: every context it names is one of its keys, and none uses itself, directly or through others. */
export function assertUsesTree(uses: Uses): void {
  for (const [name, used] of Object.entries(uses)) {
    const unknown = used.find(each => !Object.hasOwn(uses, each))
    if (unknown !== undefined) {
      throw new Error(`@newt-js/lint: the context '${name}' uses '${unknown}', which is not in \`uses\`: list every context, each with the ones it uses ([] for none).`)
    }
  }
  const done = new Set<string>()
  const visit = (name: string, path: string[]) => {
    if (path.includes(name)) {
      throw new Error(`@newt-js/lint: contexts never use each other in a cycle, and \`uses\` says ${[...path.slice(path.indexOf(name)), name].join(' → ')}.`)
    }
    if (done.has(name)) return
    for (const each of uses[name] ?? []) visit(each, [...path, name])
    done.add(name)
  }
  for (const name of Object.keys(uses)) visit(name, [])
}

/** The contexts a `<name>/<name>.context.ts` imports, but its own. */
const importedContexts = keptBy((text, file) => {
  const folder = posix.dirname(posix.dirname(file))
  const name = posix.basename(posix.dirname(file))
  const others = relativeImports(text, file).map(path => contextOf(path, folder)).filter(other => other !== null && other !== ROOT && other !== name)
  return [...new Set(others as string[])].sort()
})

/**
 * What the code of the contexts in `folder` (absolute) says each one uses: the contexts
 * its `<name>/<name>.context.ts` imports, where it is opened with what it uses. A context
 * folder with no such file uses none.
 */
function declaredUses(folder: string): Uses {
  const names = readdirSync(folder, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort()
  return Object.fromEntries(names.map(name => [name, importedContexts(posix.join(real(folder), name, `${name}.context.ts`))]))
}

/** That a file is the list of the contexts the backend opens: contexts.ts, in the folder of the contexts. */
const isContextsList = (file: string, folder: string) => real(slashed(file)) === posix.join(real(folder), 'contexts.ts')

/**
 * Each context imports only the contexts it says it uses, so they never form a cycle:
 * those `uses` lists, or, with none, those its `<name>.context.ts` imports. A context is a
 * folder of `folder`; a file directly in `folder` is in none: it imports no context, and
 * no context imports it. But for the list of the contexts the backend opens, `contexts.ts`,
 * which imports each one's `<name>.context.ts`.
 */
export const contextImports: TSESLint.RuleModule<'other' | 'declared' | 'root' | 'fromRoot' | 'tree', [{ folder: string, uses?: Uses }]> = {
  defaultOptions: [{ folder: 'src/contexts' }],
  meta: {
    type: 'problem',
    docs: { description: 'A context imports only the contexts it says it uses.' },
    messages: {
      other: "'{{path}}' is the context {{other}}'s, and {{context}} uses {{uses}}: a context imports only the ones `uses` lists for it, never in a cycle.",
      declared: "'{{path}}' is the context {{other}}'s, and {{context}}.context.ts imports {{uses}}: a context uses only the contexts its {{context}}.context.ts imports, where it is opened with them. Import it there first, if {{context}} must use it.",
      tree: '{{problem}}',
      root: "'{{path}}' is in the folder of the contexts, in none of them: no context imports it, so none reaches another through it. Move it into the context that owns it.",
      fromRoot: "'{{path}}' is the context {{other}}'s, and a file in the folder of the contexts, in none of them, imports no context.",
    },
    schema: [{
      type: 'object',
      properties: {
        folder: { type: 'string' },
        uses: { type: 'object', additionalProperties: { type: 'array', items: { type: 'string' } } },
      },
      required: ['folder'],
      additionalProperties: false,
    }],
  },
  create(context) {
    const [{ folder: written, uses: given }] = context.options
    const folder = absolute(written, rootOf(context))
    const own = contextOf(context.physicalFilename, folder)
    if (!own) return {}
    const uses = given ?? declaredUses(folder)
    try {
      assertUsesTree(uses)
    } catch (error) {
      return { Program: node => context.report({ node, messageId: 'tree', data: { problem: (error as Error).message } }) }
    }
    const allowed = uses[own] ?? []
    return importsOf((node, specifier) => {
      const path = resolved(context, specifier)
      const other = path && contextOf(path, folder)
      if (!other || other === own || allowed.includes(other)) return
      if (other === ROOT) {
        context.report({ node, messageId: 'root', data: { path: specifier } })
      } else if (own === ROOT && isContextsList(context.physicalFilename, folder) && real(path) === posix.join(real(folder), other, `${other}.context`)) {
        return
      } else if (own === ROOT) {
        context.report({ node, messageId: 'fromRoot', data: { path: specifier, other } })
      } else {
        const data = { path: specifier, other, context: own, uses: allowed.length ? allowed.join(', ') : 'no other context' }
        context.report({ node, messageId: given ? 'other' : 'declared', data })
      }
    })
  },
}
