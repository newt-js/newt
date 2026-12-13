import { join }               from 'node:path'
// --------------------------------------------------------
import type { FileChange }    from '../../../changes/apply-change/apply-change'
import type { ContextNames }  from '../../../names/names'
import type { BackendStores } from '../../../project/project'
import { CONTEXTS_FOLDER }    from '../../../project/project'
import { AUTH_KEPT }          from '../../backend/files/src-auth-ts'
import { SRC_AUTH_TS }        from '../../backend/files/src-auth-ts'
import { STORE_DATABASES }    from '../../stores/stores'
import { STORE_FILES }        from '../../stores/stores'
import { contextTs }          from '../files/context-ts'

export type ContextTemplateOptions = { backend: string, packageName: string, names: ContextNames, stores: Required<{ [K in keyof BackendStores]: NonNullable<BackendStores[K]> }>, migrated?: boolean, besideAuth?: boolean }

/** The changes to `backend`'s src/contexts/contexts.ts that open a context, on lines of its own past 80 characters, and return it. */
export function openedInContextsTs(backend: string, { folder, camel, type }: ContextNames): FileChange[] {
  const path = join(backend, 'src/contexts/contexts.ts')
  const line = `  const ${camel} = await ${type}_Context.open(platform, place)`
  return [
    {
      action: 'insert-lines',
      path,
      anchor: '  return [',
      position: 'before',
      lines: line.length <= 80 ? [line] : [`  const ${camel} = await ${type}_Context.open(`, '    platform,', '    place,', '  )'],
      imports: [`import { ${type}_Context } from './${folder}/${folder}.context'`],
    },
    { action: 'add-returned-item', path, function: 'openContexts', item: camel },
  ]
}

/** A context in `backend`, on the backend's stores: its folder, its variables, and its place in src/contexts/contexts.ts. */
export function contextTemplate({ backend, packageName, names, stores, migrated = false, besideAuth = false }: ContextTemplateOptions): FileChange[] {
  const database = STORE_DATABASES[stores.database]
  const files = STORE_FILES[stores.files]
  const at = (path: string) => join(backend, path)
  const folder = at(join(CONTEXTS_FOLDER, names.folder))
  const variables = { ...database.contextEnv(names.env, names.folder, packageName), ...files.contextEnv(names.env, names.folder, packageName) }
  return [
    { action: 'create', path: join(folder, `${names.folder}.context.ts`), content: contextTs(names, stores, besideAuth) },
    // Once it has a migration, add module removed it: the folder needs it no more.
    ...migrated ? [] : [{ action: 'create' as const, path: join(folder, 'migrations/.gitkeep'), content: '' }],
    { action: 'create', path: at('src/auth.ts'), content: SRC_AUTH_TS, kept: AUTH_KEPT },
    { action: 'complete-env', path: at('.env'), variables },
    { action: 'complete-env', path: at('.env.example'), variables },
    ...openedInContextsTs(backend, names),
  ]
}
