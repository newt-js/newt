import type { ContextNames } from '../../../names/context-names/context-names'
import type { DatabaseKind } from '../../stores/store-databases'
import { STORE_DATABASES }   from '../../stores/store-databases'
import type { FilesKind }    from '../../stores/store-files'
import { STORE_FILES }       from '../../stores/store-files'

/** The line of <ctx>.context.ts that hands the context to run. */
export const CONTEXT_TO_RUN = 'return context'

export type ContextStores = { database: DatabaseKind, files: FilesKind }

/** The head of the initialize of <ctx>.context.ts: without the contexts it is opened with, and with them. */
export function contextInitializeHead({ type }: ContextNames, withUses: boolean): string {
  const uses = withUses ? `    uses: ${type}_Uses,\n` : ''
  return `  static initialize(\n    base: ContextBase,\n${uses}  ): ${type}_Context {`
}

/** The head of the open of <ctx>.context.ts: without the contexts it is opened with, and with them. */
export function contextOpenHead({ type }: ContextNames, withUses: boolean): string {
  const uses = withUses ? `    uses: ${type}_Uses,\n` : ''
  return `  static async open(\n    platform: Platform,\n    place: DataPlace,\n${uses}  ): Promise<${type}_Context> {`
}

/** The line of the open of <ctx>.context.ts that initializes it: without the contexts it is opened with, and with them. */
export const contextInitializeCall = ({ type }: ContextNames, withUses: boolean) => `    const context = ${type}_Context.initialize(base${withUses ? ', uses' : ''})`

/** The line of <ctx>.context.ts that opens the type of the contexts it is opened with. */
export const contextUsesHead = ({ type }: ContextNames) => `export type ${type}_Uses = {`

/** The line of <ctx>.context.ts that opens its class, above which goes the type of the contexts it is opened with. */
export const contextClassHead = ({ type }: ContextNames) => `export class ${type}_Context extends BoundedContext {`

/**
 * Where it answers, in its open. Beside newt's auth, which takes the host of PUBLIC_URL, at that host too: a host a
 * context takes is its contexts' alone.
 */
function siteLines(folder: string, besideAuth: boolean): string {
  if (besideAuth) {
    return `    // At the host of PUBLIC_URL, beside auth: a host taken by a context is theirs alone.
    const site = {
      host: new URL(Bun.env.PUBLIC_URL || 'http://localhost:3000').hostname,
      app: '/${folder}',
      api: '/${folder}/api',
    }`
  }
  return `    // Its app at /${folder} and its API at /${folder}/api, unless .env says otherwise.
    const site = siteOf('${folder}')`
}

export function contextTs(names: ContextNames, stores: ContextStores, besideAuth = false): string {
  const { folder, type } = names
  const database = STORE_DATABASES[stores.database]
  const files = STORE_FILES[stores.files]
  return `import { join } from 'node:path'
import { BoundedContext, ContextBase, type DataPlace, type Platform } from '@newt-js/core/application'
import { ${database.adapter} } from '${database.from}'
import { ${files.adapter} } from '${files.from}'
${besideAuth ? '' : "import { siteOf } from '@newt-js/core/http'\n"}import { authenticate } from '../../auth'

const MIGRATIONS_FOLDER = join(import.meta.dir, 'migrations')

${contextClassHead(names)}
${contextInitializeHead(names, false)}
    return new ${type}_Context(base, {})
  }

  private constructor(
    base: ContextBase,
    modules: {},
  ) {
    super('${folder}', base, modules)
  }

${contextOpenHead(names, false)}
${siteLines(folder, besideAuth)}
    const base = await ContextBase.open({
      name: '${folder}',
      platform,
      place,
      site,
      database: { adapter: ${database.adapter}(), migrations: MIGRATIONS_FOLDER },
      files: ${files.adapter}(),
    })
    base.router.authenticateWith(authenticate)
${contextInitializeCall(names, false)}
    ${CONTEXT_TO_RUN}
  }
}
`
}
