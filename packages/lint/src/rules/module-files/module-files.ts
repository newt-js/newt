import { TSESLint }    from '@typescript-eslint/utils'
import { posix }       from 'node:path'
// --------------------------------------------------------
import { modulePlace } from '../../paths/paths'
import { rootOf }      from '../../paths/paths'

/** The folders a module may have, and what each one holds. */
const FOLDERS: Record<string, string> = {
  'events': 'its events, one file each: `<module>-<event>.ts`',
  'errors': 'its errors, one file each',
  attributes: 'its value objects, one file each',
  'services': 'the logic its use cases share, one file each',
  'workers': 'what it runs on events of other modules, one class each: `<module>.<use-case>.on.[<context>.]<module>.<event>.ts`',
  'tasks': 'what it runs at its times, one class each: `<module>.<use-case>.ts`',
  'clients': 'what it talks to outside through, a folder each: `<client>/<client>-client.ts`, the interface, and an adapter of it in `adapters/<adapter>/`',
}

/** The files every module may have, named after it. */
const KINDS = ['module', '', 'fields', 'contract', 'repository', 'routes', 'deps']

const KEBAB = '[a-z][a-z0-9]*(?:-[a-z0-9]+)*'

/** `user-access` as `UserAccess`. */
const pascal = (kebab: string) => kebab.split('-').map(word => word[0]!.toUpperCase() + word.slice(1)).join('')

/**
 * The class a file of `workers/` or `tasks/` holds, after its name: `item.archive.on.workspace.archived.ts` holds
 * `Item_Archive_On_Workspace_Archived`, and `item.purge-archived.ts` holds `Item_PurgeArchived_Task`. Undefined when
 * its name is not one of them.
 */
function classOf(module: string, folder: string, file: string): string | undefined {
  const name = file.replace(/\.ts$/, '')
  if (folder === 'workers') {
    const found = new RegExp(`^${module}\\.(${KEBAB})\\.on\\.((?:${KEBAB}\\.){1,2}${KEBAB})$`).exec(name)
    if (!found) return undefined
    return [module, found[1]!, 'on', ...found[2]!.split('.')].map(pascal).join('_')
  }
  const found = new RegExp(`^${module}\\.(${KEBAB})$`).exec(name)
  return found ? `${pascal(module)}_${pascal(found[1]!)}_Task` : undefined
}

/**
 * Every module is made of the same files, so whoever opens one (a person or an agent)
 * knows where everything is: `<m>.module.ts`, `<m>.ts`, `<m>.fields.ts`, `<m>.contract.ts`,
 * `<m>.repository.ts`, `<m>.routes.ts`, `<m>.deps.ts`,
 * `<m>-options.ts`, `index.ts` (what it offers the others), its tests, and the folders in `FOLDERS`. A module keeps one entity:
 * another is a module of its own. A worker's or a task's file says what it does, and its class is named after it.
 */
export const moduleFiles: TSESLint.RuleModule<'file' | 'folder' | 'event' | 'worker' | 'task' | 'className'> = {
  defaultOptions: [],
  meta: {
    type: 'problem',
    docs: { description: 'A module is made of the files every module has, named after it.' },
    messages: {
      file: "'{{file}}' is not a file a module has. Move its code to one of them: {{module}}.module.ts (use cases), {{module}}.ts (entity), {{module}}.fields.ts (what the entity is), {{module}}.contract.ts (its DTOs and the input of each use case), {{module}}.repository.ts, {{module}}.routes.ts, {{module}}.deps.ts, {{module}}-options.ts, index.ts (what it offers the others), or a *.test.ts. A module keeps one entity: another is a module of its own.",
      folder: "'{{folder}}' is not a folder a module has: its folders are {{folders}}.",
      event: "An event's file is named '{{module}}-<event>.ts', not '{{file}}': rename it.",
      worker: "A worker's file says what it runs and on what: '{{module}}.<use-case>.on.<module>.<event>.ts', or '{{module}}.<use-case>.on.<context>.<module>.<event>.ts' for an event of another context, not '{{file}}'.",
      task: "A task's file says the use case it runs: '{{module}}.<use-case>.ts', not '{{file}}'.",
      className: "The class of '{{file}}' is named after it: {{expected}}, not {{found}}.",
    },
    schema: [],
  },
  create(context) {
    const place = modulePlace(context.filename, rootOf(context))
    if (!place) return {}
    const { module, inside } = place
    const [first = '', ...rest] = inside.split('/')
    return {
      Program(node) {
        if (rest.length === 0) {
          const files = [...KINDS.map(kind => `${module}${kind ? `.${kind}` : ''}.ts`), `${module}-options.ts`, 'index.ts']
          if (!files.includes(first) && !first.endsWith('.test.ts')) {
            context.report({ node, messageId: 'file', data: { file: first, module } })
          }
          return
        }
        if (!Object.hasOwn(FOLDERS, first)) {
          context.report({ node, messageId: 'folder', data: { folder: first, folders: Object.keys(FOLDERS).join(', ') } })
          return
        }
        const file = posix.basename(inside)
        if (file.endsWith('.test.ts')) return
        if (first === 'events' && !file.startsWith(`${module}-`)) {
          context.report({ node, messageId: 'event', data: { module, file } })
        }
        if (first !== 'workers' && first !== 'tasks') return
        const expected = classOf(module, first, file)
        if (expected === undefined) {
          context.report({ node, messageId: first === 'workers' ? 'worker' : 'task', data: { module, file } })
          return
        }
        for (const statement of node.body) {
          const declared = statement.type === 'ExportNamedDeclaration' ? statement.declaration : undefined
          if (declared?.type !== 'ClassDeclaration' || !declared.id || declared.id.name === expected) continue
          context.report({ node: declared.id, messageId: 'className', data: { file, expected, found: declared.id.name } })
        }
      },
    }
  },
}
