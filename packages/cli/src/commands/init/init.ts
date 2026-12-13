import { basename }          from 'node:path'
import { dirname }           from 'node:path'
import { isAbsolute }        from 'node:path'
import { join }              from 'node:path'
import { normalize }         from 'node:path'
import { relative }          from 'node:path'
import { resolve }           from 'node:path'
// --------------------------------------------------------
import { checkedName }       from '../../names/names'
import { packageNameOf }     from '../../names/names'
import { backendStores }     from '../../project/backend-stores/backend-stores'
import { envValues }         from '../../project/env-values/env-values'
import { findWorkspaceRoot } from '../../project/find-workspace-root/find-workspace-root'
import { isBackend }         from '../../project/is-backend/is-backend'
import { backendTemplate }   from '../../templates/backend/backend-template/backend-template'
import type { ClusterName }  from '../../templates/backend/clusters'
import { monorepoTemplate }  from '../../templates/monorepo/monorepo-template/monorepo-template'
import type { Stores }       from '../../templates/stores/stores'
import { templateVersions }  from '../../templates/template-versions/template-versions'
import { BACKEND_OPTIONS }   from '../backend-options'
import { eslintWarnings }    from '../backend-options'
import { portOf }            from '../backend-options'
import { storesOf }          from '../backend-options'
import type { Ask }          from '../command'
import { CommandError }      from '../command'
import { defineCommand }     from '../command'

const SUGGESTED_NAME = 'my-app'

const THIS_FOLDER = '.'

/** Where the project goes and its name: the one given, or asked; `.` is this folder, named after it. */
async function projectFolder(args: string[], cwd: string, ask: Ask | null): Promise<{ folder: string, name: string }> {
  if (args.length > 1) {
    throw new CommandError(`newt init takes one name, and was given ${args.join(' ')}`)
  }
  const name = args[0] ?? await ask?.('What is your project named?', SUGGESTED_NAME)
  if (name === undefined) {
    throw new CommandError("newt init needs the project's name: newt init <name>, or newt init . for this folder")
  }
  if (name === THIS_FOLDER) {
    return { folder: THIS_FOLDER, name: packageNameOf(basename(cwd)) }
  }
  return { folder: checkedName(name), name }
}

type ProjectKind = 'backend' | 'monorepo'

const KINDS: ProjectKind[] = ['backend', 'monorepo']

const isKind = (answer: string): answer is ProjectKind => (KINDS as string[]).includes(answer)

const TRIES = 3

/** Asks again on an answer that is neither, a few times. */
async function askProjectKind(ask: Ask): Promise<ProjectKind> {
  let answer = ''
  for (let tried = 0; tried < TRIES; tried++) {
    answer = (await ask(tried === 0 ? 'A backend or a monorepo?' : `'${answer}' is neither: a backend or a monorepo?`, 'backend')).toLowerCase()
    if (isKind(answer)) return answer
  }
  throw new CommandError(`'${answer}' is neither: answer backend or monorepo`)
}

/** The folder of the monorepo's first backend, inside its root. */
function backendInRoot(given: string): string {
  const folder = normalize(given).replace(/\/$/, '')
  if (isAbsolute(folder) || folder === '.' || folder.startsWith('..')) {
    throw new CommandError(`--backend ${given} is not a folder inside the monorepo, as apps/api is`)
  }
  checkedName(basename(folder))
  return folder
}

const SUGGESTED = 'api'

const NONE = 'none'

/** The folder of the monorepo's first backend, asked: a name goes in apps/, a path stays as it is, and none leaves the monorepo empty. */
async function askFirstBackend(ask: Ask): Promise<string | undefined> {
  const answer = (await ask(`Its first backend's name, or ${NONE}?`, SUGGESTED)).trim()
  if (answer.toLowerCase() === NONE) return undefined
  return backendInRoot(answer.includes('/') ? answer : `apps/${answer}`)
}

type AskedChoices = { db?: string | undefined, files?: string | undefined, cluster?: string | undefined, port?: string | undefined }

async function clusterOf(backend: string): Promise<ClusterName | undefined> {
  const code = await Bun.file(join(backend, 'src/index.ts')).text().catch(() => null)
  if (code === null) return undefined
  return code.includes('new ValkeyCluster(') ? 'valkey' : 'memory'
}

/** The stores of a backend that is there already, which newt keeps over the ones asked, with a warning for each asked otherwise. */
async function keptChoices(backend: string, folder: string, asked: AskedChoices, stores: Stores): Promise<{ stores: Stores, warnings: string[] }> {
  const found = await backendStores(backend).catch(() => ({ database: undefined, files: undefined }))
  const cluster = await clusterOf(backend)
  const env = await Bun.file(join(backend, '.env')).text().catch(() => null)
  const port = env === null ? undefined : envValues(env).get('PORT')
  const at = (file: string) => join(folder, file)
  const differs = (given: string | undefined, kept: string | undefined): kept is string => kept !== undefined && given !== undefined && given !== kept
  return {
    stores: { database: found.database ?? stores.database, files: found.files ?? stores.files, cluster: cluster ?? stores.cluster },
    warnings: [
      ...differs(asked.db, found.database) ? [`${at('package.json')} gives its contexts ${found.database}, and newt kept it: change it by hand to ${asked.db}, and each context's adapter`] : [],
      ...differs(asked.files, found.files) ? [`${at('package.json')} keeps its contexts' files in ${found.files}, and newt kept it: change it by hand to ${asked.files}, and each context's adapter`] : [],
      ...differs(asked.cluster, cluster) ? [`${at('src/index.ts')} runs on the ${cluster} cluster, and newt kept it: change it by hand to run on ${asked.cluster}`] : [],
      ...port !== undefined && asked.port !== undefined && Number(asked.port) !== Number(port) ? [`${at('.env')} has PORT=${port}, and newt kept it: write PORT=${asked.port} in it`] : [],
    ],
  }
}

export const INIT = defineCommand({
  name: 'init',
  summary: 'Creates a backend, or a monorepo, in a new folder or in this one with .',
  args: '[name]',
  options: {
    ...BACKEND_OPTIONS,
    monorepo: { type: 'boolean', description: 'A monorepo, empty unless --backend gives its first backend' },
    backend: { type: 'string', value: 'folder', description: "The monorepo's first backend, as apps/api" },
  },
  run: async ({ args, cwd, options, ask }) => {
    const interactive = args.length === 0 && ask !== null
    const { folder, name } = await projectFolder(args, cwd, ask)
    const kind = options.monorepo ? 'monorepo' : interactive && ask ? await askProjectKind(ask) : 'backend'
    if (kind === 'backend' && options.backend !== undefined) {
      throw new CommandError('--backend says where a monorepo has its first backend: add --monorepo')
    }
    const target = resolve(cwd, folder)
    const root = await findWorkspaceRoot(target)
    if (root && root.folder === target && kind === 'backend') {
      throw new CommandError(`${folder} is a monorepo already: add a backend to it with newt add backend apps/<name>`)
    }
    if (root && !(kind === 'monorepo' && root.folder === target)) {
      throw new CommandError(`${folder} is inside the monorepo at ${relative(cwd, root.folder) || '.'}: add the backend to it with newt add backend ${relative(cwd, target) || '.'}`)
    }
    for (let above = dirname(target); above !== dirname(above); above = dirname(above)) {
      if (await isBackend(above)) throw new CommandError(`${folder} is inside the backend at ${relative(cwd, above) || '.'}: make the project in a folder of its own`)
    }
    if (kind === 'monorepo' && await isBackend(target)) {
      throw new CommandError(`${folder} is a backend: a monorepo goes in a folder of its own, with this backend moved into it by hand`)
    }
    const backend = kind === 'backend' ? undefined
      : options.backend !== undefined ? backendInRoot(options.backend)
        : interactive && ask ? await askFirstBackend(ask) : undefined
    const backendFolder = kind === 'backend' ? folder : backend && join(folder, backend)
    const port = portOf(options.port)
    const versions = await templateVersions()
    const kept = backendFolder === undefined
      ? { stores: storesOf(options), warnings: [] }
      : await keptChoices(join(cwd, backendFolder), backendFolder, options, storesOf(options))
    const stores = kept.stores
    const changes = kind === 'monorepo'
      ? monorepoTemplate({ folder, name, backend, port, stores, versions })
      : backendTemplate({ folder, name, port, stores, versions })
    const warnings = [
      ...kept.warnings,
      ...backendFolder === undefined ? [] : await eslintWarnings(join(cwd, backendFolder), backendFolder),
    ]
    const run = backendFolder === undefined ? 'bunx newt add backend apps/<name>' : 'bun run dev'
    return { changes, warnings, nextSteps: [...folder === '.' ? [] : [`cd ${folder}`], 'bun install', run] }
  },
})
