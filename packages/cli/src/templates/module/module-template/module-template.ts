import { join }              from 'node:path'
// --------------------------------------------------------
import type { FileChange }   from '../../../changes/apply-change/apply-change'
import type { ContextNames } from '../../../names/names'
import type { ModuleNames }  from '../../../names/names'
import { CONTEXTS_FOLDER }   from '../../../project/project'
import { fittedCall }        from '../../code/code'
import { fitting }           from '../../code/code'
import type { DatabaseKind } from '../../stores/stores'
import { apiTs }             from '../files/api-ts'
import { contractTs }        from '../files/contract-ts'
import { entityTs }          from '../files/entity-ts'
import { errorNotFoundTs }   from '../files/error-not-found-ts'
import { eventCreatedTs }    from '../files/event-created-ts'
import { fieldsTs }          from '../files/fields-ts'
import { idTs }              from '../files/id-ts'
import { indexTs }           from '../files/index-ts'
import { moduleTestTs }      from '../files/module-test-ts'
import { moduleTs }          from '../files/module-ts'
import { repositoryTs }      from '../files/repository-ts'
import { moduleMigration }   from '../migrations'

export type ModuleTemplateOptions = { backend: string, context: ContextNames, names: ModuleNames, database: DatabaseKind, migration: string }

/** The line of <ctx>.context.ts that initializes a module. */
function initializedLine({ module, type }: ModuleNames): string {
  return fitting(
    `    const ${module} = ${type}_Module.initialize(base)`,
    `    const ${module} =\n      ${type}_Module.initialize(base)`,
    fittedCall('    ', `const ${module} = ${type}_Module.initialize`, ['base']),
  )
}

/**
 * A module of a context: its files, its table's migration in its context's, its place, unpublished, in <ctx>.context.ts,
 * and its endpoints in <ctx>.api.ts, which the context mounts.
 */
export function moduleTemplate({ backend, context, names, database, migration }: ModuleTemplateOptions): FileChange[] {
  const contextFolder = join(backend, CONTEXTS_FOLDER, context.folder)
  const folder = join(contextFolder, 'modules', names.folder)
  const files: Record<string, string> = {
    [`attributes/${names.folder}-id.ts`]: idTs(names),
    [`${names.folder}.fields.ts`]: fieldsTs(names),
    [`${names.folder}.contract.ts`]: contractTs(names),
    [`events/${names.folder}-created.ts`]: eventCreatedTs(names),
    [`errors/${names.folder}-not-found.ts`]: errorNotFoundTs(names),
    [`${names.folder}.ts`]: entityTs(names),
    [`${names.folder}.repository.ts`]: repositoryTs(names),
    [`${names.folder}.module.ts`]: moduleTs(names),
    [`${names.folder}.api.ts`]: apiTs(names),
    ['index.ts']: indexTs(names),
    [`${names.folder}.module.test.ts`]: moduleTestTs(names, context, database),
  }
  const sql = moduleMigration(names, database)
  return [
    ...Object.entries(files).map(([path, content]): FileChange => ({ action: 'create', path: join(folder, path), content })),
    ...sql ? [
      { action: 'create', path: join(contextFolder, 'migrations', `${migration}_${names.migration}_up.sql`), content: sql.up } as const,
      { action: 'create', path: join(contextFolder, 'migrations', `${migration}_${names.migration}_down.sql`), content: sql.down } as const,
      { action: 'remove-unchanged', path: join(contextFolder, 'migrations/.gitkeep'), content: '', why: 'the folder has its migrations now' } as const,
    ] : [],
    {
      action: 'wire-module',
      path: join(contextFolder, `${context.folder}.context.ts`),
      className: `${context.type}_Context`,
      name: names.module,
      type: `${names.type}_Module`,
      declaration: initializedLine(names),
      imports: [`import { ${names.type}_Module } from './modules/${names.folder}/${names.folder}.module'`],
    },
    // Its endpoints in its context's API, which the context mounts.
    {
      action: 'wire-api',
      path: join(contextFolder, `${context.folder}.api.ts`),
      context: context.folder,
      function: `${context.camel}Api`,
      apiType: `${context.type}Api`,
      name: names.module,
      type: `${names.type}_Module`,
      imports: [`import type { ${names.type}_Module } from './modules/${names.folder}/${names.folder}.module'`],
    },
    {
      action: 'insert-lines',
      path: join(contextFolder, `${context.folder}.context.ts`),
      anchor: `super('${context.folder}', base, modules)`,
      position: 'after',
      lines: [`    base.router.mount(${context.camel}Api(modules))`],
      imports: [`import { ${context.camel}Api } from './${context.folder}.api'`],
    },
  ]
}
